"""
Learning analytics aggregation service computing quiz scores, topic accuracy,
flashcard mastery, schedule adherence, and study activity.
"""
from datetime import datetime, timezone
import uuid

from services.firestore_client import list_user_documents, save_document

ACTIVITIES_COLLECTION = "study_activities"
MATERIALS_COLLECTION = "materials"
SUMMARIES_COLLECTION = "summaries"
FLASHCARDS_COLLECTION = "flashcard_decks"
QUIZ_ATTEMPTS_COLLECTION = "quiz_attempts"
SCHEDULES_COLLECTION = "study_schedules"


def log_study_activity(
    user_id: str,
    activity_type: str,
    topic: str | None = None,
    duration_minutes: int | float = 0,
    notes: str | None = None,
) -> dict:
    activity_id = str(uuid.uuid4())
    record = {
        "activity_id": activity_id,
        "user_id": user_id,
        "activity_type": activity_type.strip(),
        "topic": topic.strip() if isinstance(topic, str) and topic.strip() else None,
        "duration_minutes": round(float(duration_minutes), 1),
        "notes": notes.strip() if isinstance(notes, str) and notes.strip() else None,
        "recorded_at": datetime.now(timezone.utc).isoformat(),
    }
    save_document(ACTIVITIES_COLLECTION, activity_id, record)
    return record


def compute_learning_analytics(user_id: str) -> dict:
    materials = list_user_documents(MATERIALS_COLLECTION, user_id)
    summaries = list_user_documents(SUMMARIES_COLLECTION, user_id)
    decks = list_user_documents(FLASHCARDS_COLLECTION, user_id)
    attempts = list_user_documents(QUIZ_ATTEMPTS_COLLECTION, user_id)
    schedules = list_user_documents(SCHEDULES_COLLECTION, user_id)
    activities = list_user_documents(ACTIVITIES_COLLECTION, user_id)

    attempts.sort(key=lambda a: a.get("evaluated_at", ""))

    # Quiz performance & topic accuracy
    score_trend: list[dict] = []
    topic_totals: dict[str, dict] = {}
    for att in attempts:
        score_trend.append(
            {
                "attempt_id": att.get("attempt_id"),
                "quiz_id": att.get("quiz_id"),
                "total_score": att.get("total_score", 0),
                "total_questions": att.get("total_questions", 0),
                "percentage": att.get("percentage", 0.0),
                "evaluated_at": att.get("evaluated_at"),
            }
        )
        for tp in att.get("topic_performance", []):
            topic_name = tp.get("topic")
            if not isinstance(topic_name, str) or not topic_name:
                continue
            agg = topic_totals.setdefault(
                topic_name, {"correct": 0, "total": 0, "score": 0.0, "max_score": 0.0}
            )
            agg["correct"] += int(tp.get("correct", 0))
            agg["total"] += int(tp.get("total", 0))
            agg["score"] += float(tp.get("score", 0.0))
            agg["max_score"] += float(tp.get("max_score", 0.0))

    attempts_count = len(attempts)
    avg_quiz_pct = (
        round(sum(float(a.get("percentage", 0.0)) for a in attempts) / attempts_count, 1)
        if attempts_count > 0
        else 0.0
    )
    latest_quiz_pct = float(attempts[-1].get("percentage", 0.0)) if attempts_count > 0 else 0.0

    topic_accuracy: list[dict] = []
    for topic_name, agg in topic_totals.items():
        pct = round((agg["score"] / agg["max_score"]) * 100, 1) if agg["max_score"] > 0 else 0.0
        topic_accuracy.append(
            {
                "topic": topic_name,
                "correct": agg["correct"],
                "total": agg["total"],
                "percentage": pct,
                "is_weak": pct < 60.0,
            }
        )
    topic_accuracy.sort(key=lambda item: item["percentage"])
    weak_topics = [item["topic"] for item in topic_accuracy if item["is_weak"]]

    # Flashcard mastery
    total_cards = 0
    mastered = 0
    familiar = 0
    need_review = 0
    for deck in decks:
        for card in deck.get("cards", []):
            total_cards += 1
            status = card.get("mastery_status", "need_review")
            if status == "mastered":
                mastered += 1
            elif status == "familiar":
                familiar += 1
            else:
                need_review += 1
    mastery_pct = round((mastered / total_cards) * 100, 1) if total_cards > 0 else 0.0

    # Schedule progress
    total_tasks = 0
    completed_tasks = 0
    for sch in schedules:
        for task in sch.get("tasks", []):
            total_tasks += 1
            if task.get("status") == "completed":
                completed_tasks += 1
    pending_tasks = total_tasks - completed_tasks
    adherence_pct = round((completed_tasks / total_tasks) * 100, 1) if total_tasks > 0 else 0.0

    activities.sort(key=lambda a: a.get("recorded_at", ""), reverse=True)
    total_study_minutes = round(sum(float(a.get("duration_minutes", 0)) for a in activities), 1)

    recommendations: list[str] = []
    if weak_topics:
        recommendations.append(f"Prioritize revision for weak topics: {', '.join(weak_topics)}.")
    if need_review > 0:
        recommendations.append(f"Review {need_review} flashcard(s) marked 'need_review'.")
    if pending_tasks > 0:
        recommendations.append(f"Complete {pending_tasks} pending study schedule task(s).")
    if not recommendations:
        recommendations.append("Keep maintaining consistent study sessions and practice quizzes.")

    return {
        "overview": {
            "total_materials": len(materials),
            "total_summaries": len(summaries),
            "total_flashcard_decks": len(decks),
            "total_quizzes_taken": attempts_count,
            "average_quiz_percentage": avg_quiz_pct,
            "schedule_adherence_percentage": adherence_pct,
            "total_study_minutes": total_study_minutes,
        },
        "quiz_performance": {
            "attempts_count": attempts_count,
            "average_percentage": avg_quiz_pct,
            "latest_percentage": latest_quiz_pct,
            "score_trend": score_trend,
        },
        "topic_accuracy": topic_accuracy,
        "weak_topics": weak_topics,
        "flashcard_mastery": {
            "total_cards": total_cards,
            "mastered": mastered,
            "familiar": familiar,
            "need_review": need_review,
            "mastery_percentage": mastery_pct,
        },
        "schedule_progress": {
            "total_tasks": total_tasks,
            "completed_tasks": completed_tasks,
            "pending_tasks": pending_tasks,
            "adherence_percentage": adherence_pct,
        },
        "recent_activity": activities[:20],
        "recommendations": recommendations,
    }
