from __future__ import annotations

import re

from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter()


# ── Request / Response models ───────────────────────────────

class GenerateTasksRequest(BaseModel):
    crisisTitle: str
    crisisDescription: str
    severity: str
    volunteerCount: int = Field(ge=0)
    availableDNATypes: list[str] = []


class GeneratedTask(BaseModel):
    title: str
    description: str
    priority: int
    requiredDNA: str | None = None
    estimatedHours: float


class GenerateTasksResponse(BaseModel):
    tasks: list[GeneratedTask]


class DebriefRequest(BaseModel):
    missionTitle: str
    crisisTitle: str
    tasksCompleted: int = Field(ge=0)
    tasksFailed: int = Field(ge=0)
    volunteersCount: int = Field(ge=0)
    hoursSpent: float = Field(ge=0)
    severity: str


class DebriefResponse(BaseModel):
    debrief: str


# ── Keyword → task mapping ──────────────────────────────────

_KEYWORD_TASKS: dict[str, list[tuple[str, str]]] = {
    "medical": [
        ("First aid station", "Set up and operate a first aid station for affected individuals"),
        ("Medical supply distribution", "Coordinate and distribute medical supplies to those in need"),
    ],
    "food": [
        ("Food preparation", "Organize food preparation for affected communities"),
        ("Distribution coordination", "Coordinate distribution points and logistics for food delivery"),
    ],
    "evacuation": [
        ("Transport coordination", "Coordinate transport vehicles and evacuation routes"),
        ("Registration point", "Set up and manage registration points for evacuees"),
    ],
    "cleanup": [
        ("Area assessment", "Assess affected areas and map out cleanup priorities"),
        ("Debris removal teams", "Organize and lead teams for debris removal and site clearing"),
    ],
}

_DEFAULT_TASKS: list[tuple[str, str]] = [
    ("Situation assessment", "Assess the current situation and identify immediate needs"),
    ("Volunteer coordination", "Coordinate volunteer teams and assign responsibilities"),
    ("Communication hub", "Set up a communication hub to keep all stakeholders informed"),
    ("Resource management", "Track and manage available resources and supplies"),
]

_DNA_TASK_MAPPING: dict[str, list[str]] = {
    "LEADER": ["coordination", "lead", "manage", "hub"],
    "ORGANIZER": ["coordination", "manage", "registration", "distribution", "resource"],
    "EXECUTOR": ["removal", "preparation", "station", "transport", "setup"],
    "MEDIATOR": ["communication", "registration", "coordination", "hub"],
    "CREATOR": ["assessment", "solution", "hub"],
}

_SEVERITY_PRIORITY: dict[str, int] = {
    "CRITICAL": 10,
    "HIGH": 7,
    "MEDIUM": 5,
    "LOW": 3,
}

_SEVERITY_HOURS_MULTIPLIER: dict[str, float] = {
    "CRITICAL": 2.0,
    "HIGH": 1.5,
    "MEDIUM": 1.0,
    "LOW": 0.75,
}


def _match_dna(title: str, description: str, available: list[str]) -> str | None:
    text = f"{title} {description}".lower()
    for dna_type in available:
        keywords = _DNA_TASK_MAPPING.get(dna_type, [])
        if any(kw in text for kw in keywords):
            return dna_type
    return None


# ── Endpoints ────────────────────────────────────────────────

@router.post("/generate-tasks", response_model=GenerateTasksResponse)
async def generate_tasks(body: GenerateTasksRequest) -> GenerateTasksResponse:
    combined = f"{body.crisisTitle} {body.crisisDescription}".lower()

    matched_tasks: list[tuple[str, str]] = []
    for keyword, tasks in _KEYWORD_TASKS.items():
        if re.search(rf"\b{keyword}\b", combined) or keyword in combined:
            matched_tasks.extend(tasks)

    if not matched_tasks:
        matched_tasks = list(_DEFAULT_TASKS)

    base_priority = _SEVERITY_PRIORITY.get(body.severity.upper(), 5)
    hours_mult = _SEVERITY_HOURS_MULTIPLIER.get(body.severity.upper(), 1.0)

    result: list[GeneratedTask] = []
    for i, (title, desc) in enumerate(matched_tasks):
        priority = max(1, base_priority - i)
        dna = _match_dna(title, desc, body.availableDNATypes)
        estimated = round(2.0 * hours_mult, 1)

        result.append(
            GeneratedTask(
                title=title,
                description=desc,
                priority=priority,
                requiredDNA=dna,
                estimatedHours=estimated,
            )
        )

    return GenerateTasksResponse(tasks=result)


@router.post("/debrief", response_model=DebriefResponse)
async def generate_debrief(body: DebriefRequest) -> DebriefResponse:
    total = body.tasksCompleted + body.tasksFailed
    rate = round((body.tasksCompleted / total) * 100) if total > 0 else 0

    if rate >= 90:
        achievements = "Excellent execution with high task completion rate. Team coordination was outstanding."
    elif rate >= 70:
        achievements = "Good overall performance with most objectives achieved. Team showed strong commitment."
    elif rate >= 50:
        achievements = "Moderate success with room for improvement. Core objectives were partially met."
    else:
        achievements = "Challenging mission with significant obstacles. Team persevered under difficult conditions."

    if body.tasksFailed > 0:
        improvements = (
            f"{body.tasksFailed} task(s) were not completed. "
            "Consider additional resource allocation and contingency planning for future missions."
        )
    else:
        improvements = "All tasks completed successfully. Maintain current protocols and team structure."

    severity_upper = body.severity.upper()
    if severity_upper == "CRITICAL":
        recommendations = (
            "For future critical-severity crises: pre-position supplies, "
            "maintain standby volunteer roster, and establish rapid deployment protocols."
        )
    elif severity_upper == "HIGH":
        recommendations = (
            "For future high-severity crises: ensure faster initial response, "
            "improve inter-team communication, and conduct regular readiness drills."
        )
    else:
        recommendations = (
            "Continue building volunteer capacity and refining standard operating procedures "
            "for similar future events."
        )

    debrief = (
        f"Mission Debrief Report\n"
        f"Crisis: {body.crisisTitle}\n"
        f"Mission: {body.missionTitle}\n"
        f"Duration: {body.hoursSpent:.1f} hours with {body.volunteersCount} volunteers\n"
        f"Tasks: {body.tasksCompleted}/{total} completed ({rate}% success)\n"
        f"\n"
        f"Key Achievements:\n{achievements}\n"
        f"\n"
        f"Areas for Improvement:\n{improvements}\n"
        f"\n"
        f"Recommendations for future similar crises:\n{recommendations}"
    )

    return DebriefResponse(debrief=debrief)
