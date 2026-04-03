from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter()

DNA_TYPES = ["LEADER", "EXECUTOR", "CREATOR", "ORGANIZER", "MEDIATOR"]

QUESTIONS = [
    {
        "id": 1,
        "text": "When facing a complex problem, I prefer to:",
        "options": [
            {"text": "Take charge and direct others", "scores": {"LEADER": 3, "ORGANIZER": 1}},
            {"text": "Break it into tasks and execute", "scores": {"EXECUTOR": 3, "ORGANIZER": 1}},
            {"text": "Brainstorm creative solutions", "scores": {"CREATOR": 3, "MEDIATOR": 1}},
            {"text": "Coordinate between team members", "scores": {"MEDIATOR": 3, "ORGANIZER": 2}},
        ],
    },
    {
        "id": 2,
        "text": "In a team meeting, I usually:",
        "options": [
            {"text": "Set the agenda and lead the discussion", "scores": {"LEADER": 3, "ORGANIZER": 2}},
            {"text": "Focus on action items and next steps", "scores": {"EXECUTOR": 3, "ORGANIZER": 1}},
            {"text": "Propose unconventional ideas", "scores": {"CREATOR": 3, "LEADER": 1}},
            {"text": "Make sure everyone's voice is heard", "scores": {"MEDIATOR": 3, "CREATOR": 1}},
        ],
    },
    {
        "id": 3,
        "text": "Under pressure and tight deadlines, I:",
        "options": [
            {"text": "Rally the team and delegate tasks", "scores": {"LEADER": 3, "EXECUTOR": 1}},
            {"text": "Put my head down and power through", "scores": {"EXECUTOR": 3, "LEADER": 1}},
            {"text": "Find a shortcut or creative workaround", "scores": {"CREATOR": 3, "EXECUTOR": 1}},
            {"text": "Keep morale up and check on teammates", "scores": {"MEDIATOR": 3, "ORGANIZER": 1}},
        ],
    },
    {
        "id": 4,
        "text": "What motivates me most in volunteer work?",
        "options": [
            {"text": "Making an impact and seeing results", "scores": {"LEADER": 3, "EXECUTOR": 2}},
            {"text": "Completing tasks and being reliable", "scores": {"EXECUTOR": 3, "ORGANIZER": 1}},
            {"text": "Bringing new ideas to life", "scores": {"CREATOR": 3, "MEDIATOR": 1}},
            {"text": "Building meaningful connections", "scores": {"MEDIATOR": 3, "CREATOR": 1}},
        ],
    },
    {
        "id": 5,
        "text": "When communicating with others, I tend to:",
        "options": [
            {"text": "Be direct and assertive", "scores": {"LEADER": 3, "EXECUTOR": 1}},
            {"text": "Be precise and factual", "scores": {"EXECUTOR": 2, "ORGANIZER": 3}},
            {"text": "Use stories and metaphors", "scores": {"CREATOR": 3, "MEDIATOR": 2}},
            {"text": "Listen first, then respond thoughtfully", "scores": {"MEDIATOR": 3, "ORGANIZER": 1}},
        ],
    },
    {
        "id": 6,
        "text": "During a conflict between teammates, I:",
        "options": [
            {"text": "Make a decisive call to resolve it quickly", "scores": {"LEADER": 3, "MEDIATOR": 1}},
            {"text": "Focus on facts and find a logical solution", "scores": {"ORGANIZER": 3, "EXECUTOR": 2}},
            {"text": "Suggest a compromise no one considered", "scores": {"CREATOR": 3, "MEDIATOR": 2}},
            {"text": "Mediate and help both sides understand each other", "scores": {"MEDIATOR": 3, "LEADER": 1}},
        ],
    },
    {
        "id": 7,
        "text": "When planning a project, I focus on:",
        "options": [
            {"text": "The vision and end goal", "scores": {"LEADER": 3, "CREATOR": 1}},
            {"text": "The concrete steps and milestones", "scores": {"EXECUTOR": 3, "ORGANIZER": 2}},
            {"text": "Innovative approaches and possibilities", "scores": {"CREATOR": 3, "ORGANIZER": 1}},
            {"text": "Timelines, checklists, and resource allocation", "scores": {"ORGANIZER": 3, "EXECUTOR": 1}},
        ],
    },
    {
        "id": 8,
        "text": "My ideal creative process involves:",
        "options": [
            {"text": "Pitching bold ideas and inspiring the team", "scores": {"LEADER": 2, "CREATOR": 3}},
            {"text": "Implementing and iterating on proven methods", "scores": {"EXECUTOR": 3, "ORGANIZER": 1}},
            {"text": "Experimenting freely without constraints", "scores": {"CREATOR": 3, "LEADER": 1}},
            {"text": "Gathering input from diverse perspectives", "scores": {"MEDIATOR": 3, "CREATOR": 2}},
        ],
    },
    {
        "id": 9,
        "text": "If a teammate is struggling, I would:",
        "options": [
            {"text": "Reassign the task to keep things on track", "scores": {"LEADER": 3, "ORGANIZER": 1}},
            {"text": "Jump in and help them finish the work", "scores": {"EXECUTOR": 3, "MEDIATOR": 1}},
            {"text": "Suggest a different approach to the problem", "scores": {"CREATOR": 3, "EXECUTOR": 1}},
            {"text": "Have a private chat to understand what's wrong", "scores": {"MEDIATOR": 3, "LEADER": 1}},
        ],
    },
    {
        "id": 10,
        "text": "I believe a successful team needs most:",
        "options": [
            {"text": "A strong leader with a clear vision", "scores": {"LEADER": 3, "ORGANIZER": 1}},
            {"text": "Disciplined members who deliver on time", "scores": {"EXECUTOR": 3, "LEADER": 1}},
            {"text": "Freedom to innovate and experiment", "scores": {"CREATOR": 3, "MEDIATOR": 1}},
            {"text": "Trust, respect, and open communication", "scores": {"MEDIATOR": 3, "ORGANIZER": 2}},
        ],
    },
    {
        "id": 11,
        "text": "When receiving feedback, I prefer:",
        "options": [
            {"text": "Big-picture strategic suggestions", "scores": {"LEADER": 3, "CREATOR": 1}},
            {"text": "Specific, actionable improvements", "scores": {"EXECUTOR": 3, "ORGANIZER": 2}},
            {"text": "Open-ended discussion about possibilities", "scores": {"CREATOR": 3, "MEDIATOR": 1}},
            {"text": "A supportive conversation about growth", "scores": {"MEDIATOR": 3, "EXECUTOR": 1}},
        ],
    },
    {
        "id": 12,
        "text": "In a new environment, I first:",
        "options": [
            {"text": "Identify who's in charge and what needs to change", "scores": {"LEADER": 3, "ORGANIZER": 1}},
            {"text": "Find tasks I can start working on immediately", "scores": {"EXECUTOR": 3, "CREATOR": 1}},
            {"text": "Observe and imagine how things could be improved", "scores": {"CREATOR": 3, "ORGANIZER": 2}},
            {"text": "Introduce myself and build relationships", "scores": {"MEDIATOR": 3, "LEADER": 1}},
        ],
    },
    {
        "id": 13,
        "text": "When things go wrong, my first instinct is to:",
        "options": [
            {"text": "Take responsibility and course-correct", "scores": {"LEADER": 3, "EXECUTOR": 2}},
            {"text": "Analyze what failed and fix it step by step", "scores": {"ORGANIZER": 3, "EXECUTOR": 2}},
            {"text": "Reframe the setback as a learning opportunity", "scores": {"CREATOR": 3, "MEDIATOR": 1}},
            {"text": "Check in on how the team is feeling", "scores": {"MEDIATOR": 3, "ORGANIZER": 1}},
        ],
    },
    {
        "id": 14,
        "text": "The skill I'm most proud of:",
        "options": [
            {"text": "Inspiring and motivating people", "scores": {"LEADER": 3, "MEDIATOR": 2}},
            {"text": "Getting things done efficiently", "scores": {"EXECUTOR": 3, "ORGANIZER": 1}},
            {"text": "Thinking outside the box", "scores": {"CREATOR": 3, "LEADER": 1}},
            {"text": "Building organized systems and processes", "scores": {"ORGANIZER": 3, "EXECUTOR": 1}},
        ],
    },
    {
        "id": 15,
        "text": "My dream volunteer role would involve:",
        "options": [
            {"text": "Leading a team towards a meaningful goal", "scores": {"LEADER": 3, "ORGANIZER": 1}},
            {"text": "Hands-on work where I can see direct impact", "scores": {"EXECUTOR": 3, "CREATOR": 1}},
            {"text": "Designing campaigns or creating content", "scores": {"CREATOR": 3, "MEDIATOR": 1}},
            {"text": "Welcoming newcomers and building community", "scores": {"MEDIATOR": 3, "LEADER": 1}},
        ],
    },
]

PROFILES = {
    "LEADER": {
        "title": "Natural Commander",
        "description": "You're a born leader who thrives when guiding others toward a shared vision. Your confidence and decisiveness inspire teams to take on ambitious challenges and achieve what seems impossible.",
        "strengths": ["Decision-making", "Inspiring others", "Strategic thinking"],
        "challenges": ["Active listening", "Delegating details"],
        "bestRoles": ["Team lead", "Coordinator", "Spokesperson"],
        "compatibleWith": ["EXECUTOR", "MEDIATOR"],
        "emoji": "\U0001f451",
    },
    "EXECUTOR": {
        "title": "Reliable Force",
        "description": "You're the backbone of any team — dependable, efficient, and action-oriented. When something needs to get done, you're the person everyone counts on to deliver quality results on time.",
        "strengths": ["Follow-through", "Reliability", "Efficiency"],
        "challenges": ["Adapting to sudden change", "Big-picture thinking"],
        "bestRoles": ["Task specialist", "Logistics", "Hands-on fieldwork"],
        "compatibleWith": ["LEADER", "ORGANIZER"],
        "emoji": "\u26a1",
    },
    "CREATOR": {
        "title": "Innovation Engine",
        "description": "You bring fresh energy and original ideas wherever you go. Your creative thinking helps teams break out of ruts and discover novel solutions to complex problems.",
        "strengths": ["Creativity", "Problem-solving", "Fresh perspectives"],
        "challenges": ["Routine tasks", "Strict timelines"],
        "bestRoles": ["Content & design", "Campaign ideation", "New initiative development"],
        "compatibleWith": ["ORGANIZER", "MEDIATOR"],
        "emoji": "\U0001f3a8",
    },
    "ORGANIZER": {
        "title": "System Builder",
        "description": "You bring order out of chaos. Your talent for creating efficient systems and processes ensures that projects run smoothly and nothing falls through the cracks.",
        "strengths": ["Planning", "Systems thinking", "Process improvement"],
        "challenges": ["Spontaneity", "Emotional situations"],
        "bestRoles": ["Project management", "Scheduling", "Documentation"],
        "compatibleWith": ["EXECUTOR", "CREATOR"],
        "emoji": "\U0001f4cb",
    },
    "MEDIATOR": {
        "title": "Team Glue",
        "description": "You're the heart of any team. Your empathy and communication skills create safe spaces where everyone feels valued, heard, and motivated to contribute their best.",
        "strengths": ["Empathy", "Communication", "Conflict resolution"],
        "challenges": ["Confrontation", "Making hard decisions"],
        "bestRoles": ["Community building", "Volunteer support", "Onboarding"],
        "compatibleWith": ["LEADER", "CREATOR"],
        "emoji": "\U0001f91d",
    },
}

COMPATIBILITY_MATRIX = {
    ("LEADER", "EXECUTOR"): 0.92,
    ("LEADER", "CREATOR"): 0.65,
    ("LEADER", "ORGANIZER"): 0.78,
    ("LEADER", "MEDIATOR"): 0.88,
    ("EXECUTOR", "CREATOR"): 0.55,
    ("EXECUTOR", "ORGANIZER"): 0.90,
    ("EXECUTOR", "MEDIATOR"): 0.72,
    ("CREATOR", "ORGANIZER"): 0.85,
    ("CREATOR", "MEDIATOR"): 0.82,
    ("ORGANIZER", "MEDIATOR"): 0.70,
}


class AnswerItem(BaseModel):
    questionId: int
    optionIndex: int


class AnalyzeRequest(BaseModel):
    userId: str
    answers: list[AnswerItem]


def _compute_scores(answers: list[AnswerItem]) -> dict[str, float]:
    raw: dict[str, int] = {t: 0 for t in DNA_TYPES}
    max_possible: dict[str, int] = {t: 0 for t in DNA_TYPES}

    for q in QUESTIONS:
        best_per_type: dict[str, int] = {}
        for opt in q["options"]:
            for t, s in opt["scores"].items():
                best_per_type[t] = max(best_per_type.get(t, 0), s)
        for t, s in best_per_type.items():
            max_possible[t] += s

    for ans in answers:
        question = next((q for q in QUESTIONS if q["id"] == ans.questionId), None)
        if not question:
            continue
        if ans.optionIndex < 0 or ans.optionIndex >= len(question["options"]):
            continue
        option = question["options"][ans.optionIndex]
        for t, s in option["scores"].items():
            raw[t] += s

    normalized = {}
    for t in DNA_TYPES:
        ceiling = max_possible.get(t, 1) or 1
        normalized[t] = round(raw[t] / ceiling, 2)
    return normalized


def _get_compatibility_score(t1: str, t2: str) -> float:
    if t1 == t2:
        return 1.0
    key = tuple(sorted([t1, t2]))
    return COMPATIBILITY_MATRIX.get(key, 0.5)


def _build_team_recommendation(dna_type: str) -> str:
    profile = PROFILES[dna_type]
    compat = profile["compatibleWith"]
    compat_names = [PROFILES[c]["title"] for c in compat]
    return (
        f"As a {profile['title']}, you work best with "
        f"{' and '.join(compat_names)}. "
        f"Your ideal team role: {profile['bestRoles'][0]}."
    )


@router.get("/questions")
def get_questions():
    return [
        {
            "id": q["id"],
            "text": q["text"],
            "options": [{"text": o["text"]} for o in q["options"]],
        }
        for q in QUESTIONS
    ]


@router.post("/analyze")
def analyze_dna(req: AnalyzeRequest):
    if len(req.answers) != 15:
        raise HTTPException(status_code=400, detail="Exactly 15 answers required")

    scores = _compute_scores(req.answers)
    dna_type = max(scores, key=lambda k: scores[k])
    profile = PROFILES[dna_type]

    return {
        "dnaType": dna_type,
        "scores": scores,
        "profile": {
            "title": profile["title"],
            "description": profile["description"],
            "strengths": profile["strengths"],
            "challenges": profile["challenges"],
            "bestRoles": profile["bestRoles"],
            "compatibleWith": profile["compatibleWith"],
            "emoji": profile["emoji"],
        },
        "teamRecommendation": _build_team_recommendation(dna_type),
    }


@router.get("/compatibility")
def get_compatibility(type1: str, type2: str):
    if type1 not in PROFILES or type2 not in PROFILES:
        raise HTTPException(status_code=400, detail="Invalid DNA type")
    score = _get_compatibility_score(type1, type2)
    return {
        "type1": type1,
        "type2": type2,
        "score": score,
        "description": (
            "Excellent synergy" if score >= 0.85
            else "Good compatibility" if score >= 0.7
            else "May need effort to align"
        ),
    }
