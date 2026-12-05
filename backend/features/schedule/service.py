"""
Adaptive study scheduling logic using learning progress (weak quiz topics and unmastered flashcards).
"""
from datetime import date, datetime, timedelta, timezone
import uuid

from services.firestore_client import get_document, list_user_documents, save_document

SCHEDULES_COLLECTION = "study_schedules"
QUIZ_ATTEMPTS_COLLECTION = "quiz_attempts"
FLASHCARDS_COLLECTION = "flashcard_decks"
MATERIALS_COLLECTION = "materials"
VALID_TASK_STATUSES = {"pending", "completed"}


def _collect_learning_signals(user_id: str) -> tuple[list[str], list[str]]:
    """Return (weak_topics_ordered, unmastered_flashcard_topics) for user_id."""
    topic_scores: dict[str, list[float]] = {}
    for attempt in list_user_documents(QUIZ_ATTEMPTS_COLLECTION, user_id):
        for tp in attempt.get("topic_performance", []):
            topic = tp.get("topic")
            pct = tp.get("percentage")
            if isinstance(topic, str) and isinstance(pct, (int, float)):
                topic_scores.setdefault(topic, []).append(float(pct))

    weak_topics: list[tuple[str, float]] = []
    for topic, scores in topic_scores.items():
        avg = sum(scores) / len(scores)
        if avg < 60.0:
            weak_topics.append((topic, avg))
    weak_topics.sort(key=lambda pair: pair[1])

    review_topics: list[str] = []
    for deck in list_user_documents(FLASHCARDS_COLLECTION, user_id):
        for card in deck.get("cards", []):
            if card.get("mastery_status") == "need_review":
                topic = card.get("topic")
                if isinstance(topic, str) and topic and topic not in review_topics:
                    review_topics.append(topic)

    return [t for t, _ in weak_topics], review_topics


def _compute_progress(tasks: list[dict]) -> dict:
    total = len(tasks)
    completed = sum(1 for t in tasks if t.get("status") == "completed")
    pending = total - completed
    adherence = round((completed / total) * 100, 1) if total > 0 else 0.0
    return {
        "total_tasks": total,
        "completed_tasks": completed,
        "pending_tasks": pending,
        "adherence_percentage": adherence,
    }


def _build_tasks(
    topics: list[str],
    weak_topics: list[str],
    review_topics: list[str],
    exam_dt: date,
    daily_hours: float,
) -> list[dict]:
    today = datetime.now(timezone.utc).date()
    days_until = max(1, (exam_dt - today).days)
    horizon_days = min(days_until, 14)

    ordered_topics: list[tuple[str, str]] = []
    seen_lower: set[str] = set()

    for t in weak_topics:
        if t.lower() not in seen_lower:
            seen_lower.add(t.lower())
            ordered_topics.append((t, "high"))

    for t in review_topics:
        if t.lower() not in seen_lower:
            seen_lower.add(t.lower())
            ordered_topics.append((t, "medium"))

    for t in topics:
        cleaned = t.strip()
        if cleaned and cleaned.lower() not in seen_lower:
            seen_lower.add(cleaned.lower())
            ordered_topics.append((cleaned, "normal"))

    if not ordered_topics:
        ordered_topics.append(("Core Concepts Review", "normal"))

    tasks: list[dict] = []
    for idx in range(horizon_days):
        topic, priority = ordered_topics[idx % len(ordered_topics)]
        session_date = (today + timedelta(days=idx)).isoformat()
        action = (
            f"Intensive weak-topic revision & practice quiz on {topic}"
            if priority == "high"
            else (
                f"Active-recall flashcard review on {topic}"
                if priority == "medium"
                else f"Study & summarize {topic}"
            )
        )
        tasks.append(
            {
                "id": f"t{idx + 1}",
                "date": session_date,
                "topic": topic,
                "task": action,
                "duration_hours": round(daily_hours, 2),
                "priority": priority,
                "status": "pending",
            }
        )
    return tasks


def create_schedule(
    user_id: str,
    goal: str,
    exam_date_str: str,
    daily_hours: float,
    topics: list[str] | None = None,
) -> dict:
    exam_dt = date.fromisoformat(exam_date_str)
    weak_topics, review_topics = _collect_learning_signals(user_id)

    supplied_topics = list(topics or [])
    if not supplied_topics:
        for mat in list_user_documents(MATERIALS_COLLECTION, user_id):
            subj = mat.get("subject") or mat.get("title")
            if isinstance(subj, str) and subj.strip():
                supplied_topics.append(subj.strip())

    tasks = _build_tasks(supplied_topics, weak_topics, review_topics, exam_dt, daily_hours)
    schedule_id = str(uuid.uuid4())
    now_iso = datetime.now(timezone.utc).isoformat()

    schedule = {
        "schedule_id": schedule_id,
        "user_id": user_id,
        "goal": goal.strip(),
        "exam_date": exam_dt.isoformat(),
        "daily_hours": round(daily_hours, 2),
        "prioritized_weak_topics": weak_topics,
        "tasks": tasks,
        "progress": _compute_progress(tasks),
        "created_at": now_iso,
        "updated_at": now_iso,
    }
    save_document(SCHEDULES_COLLECTION, schedule_id, schedule)
    return schedule


def list_schedules(user_id: str) -> list[dict]:
    items = list_user_documents(SCHEDULES_COLLECTION, user_id)
    items.sort(key=lambda d: d.get("created_at", ""), reverse=True)
    return items


def get_schedule(schedule_id: str, user_id: str) -> dict | None:
    doc = get_document(SCHEDULES_COLLECTION, schedule_id)
    if not doc or doc.get("user_id") != user_id:
        return None
    return doc


def update_task_status(
    schedule_id: str, task_id: str, status: str, user_id: str
) -> tuple[dict | None, str | None]:
    schedule = get_schedule(schedule_id, user_id)
    if schedule is None:
        return None, "SCHEDULE_NOT_FOUND"

    found = False
    for task in schedule.get("tasks", []):
        if task.get("id") == task_id:
            task["status"] = status
            found = True
            break

    if not found:
        return None, "TASK_NOT_FOUND"

    schedule["progress"] = _compute_progress(schedule.get("tasks", []))
    schedule["updated_at"] = datetime.now(timezone.utc).isoformat()
    save_document(SCHEDULES_COLLECTION, schedule_id, schedule)
    return schedule, None


def adapt_schedule(schedule_id: str, user_id: str) -> dict | None:
    """Re-prioritize pending tasks using the latest quiz weak topics and flashcard progress."""
    schedule = get_schedule(schedule_id, user_id)
    if schedule is None:
        return None

    weak_topics, review_topics = _collect_learning_signals(user_id)
    existing_tasks = schedule.get("tasks", [])
    completed_tasks = [t for t in existing_tasks if t.get("status") == "completed"]
    pending_tasks = [t for t in existing_tasks if t.get("status") != "completed"]

    pending_topics = [t.get("topic", "") for t in pending_tasks if t.get("topic")]
    all_topics = list(dict.fromkeys([*weak_topics, *review_topics, *pending_topics]))
    if not all_topics:
        all_topics = ["Core Concepts Review"]

    today = datetime.now(timezone.utc).date()
    daily_hours = float(schedule.get("daily_hours", 2.0))
    rebuilt_pending: list[dict] = []

    slots = max(len(pending_tasks), len(weak_topics))
    for idx in range(slots):
        topic = all_topics[idx % len(all_topics)]
        priority = (
            "high" if topic in weak_topics else ("medium" if topic in review_topics else "normal")
        )
        action = (
            f"Adaptive weak-topic revision & targeted quiz on {topic}"
            if priority == "high"
            else (
                f"Active-recall flashcard practice on {topic}"
                if priority == "medium"
                else f"Review & consolidate {topic}"
            )
        )
        orig_id = (
            pending_tasks[idx]["id"]
            if idx < len(pending_tasks)
            else f"t{len(existing_tasks) + idx + 1}"
        )
        rebuilt_pending.append(
            {
                "id": orig_id,
                "date": (today + timedelta(days=idx)).isoformat(),
                "topic": topic,
                "task": action,
                "duration_hours": round(daily_hours, 2),
                "priority": priority,
                "status": "pending",
            }
        )

    merged_tasks = [*completed_tasks, *rebuilt_pending]
    schedule["prioritized_weak_topics"] = weak_topics
    schedule["tasks"] = merged_tasks
    schedule["progress"] = _compute_progress(merged_tasks)
    schedule["updated_at"] = datetime.now(timezone.utc).isoformat()
    save_document(SCHEDULES_COLLECTION, schedule_id, schedule)
    return schedule
