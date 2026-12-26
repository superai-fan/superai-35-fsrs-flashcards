from __future__ import annotations

import math
import re
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Literal, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# ---------------------------------------------------------------------------
# FSRS-5 Constants & Pure Python Reference Implementation (MIT ts-fsrs math)
# ---------------------------------------------------------------------------

FSRS5_DECAY = 0.5
FSRS5_FACTOR = 19.0 / 81.0
S_MIN = 0.01
S_MAX = 36500.0
D_MIN = 1.0
D_MAX = 10.0

FSRS5_DEFAULT_WEIGHTS: List[float] = [
    0.40255,
    1.18385,
    3.173,
    15.69105,
    7.1949,
    0.5345,
    1.4604,
    0.0046,
    1.54575,
    0.1192,
    1.01925,
    1.9395,
    0.11,
    0.29605,
    2.2698,
    0.2315,
    2.9898,
    0.51655,
    0.6621,
]

RATING_NAMES: Dict[int, str] = {
    1: "Again",
    2: "Hard",
    3: "Good",
    4: "Easy",
}


def clamp(value: float, low: float, high: float) -> float:
    return min(max(value, low), high)


def round_to(value: float, digits: int = 8) -> float:
    return round(value, digits)


def forgetting_curve(elapsed_days: float, stability: float) -> float:
    if stability <= 0:
        return 1.0 if elapsed_days <= 0 else 0.0
    t = max(0.0, elapsed_days)
    return round_to(math.pow(1.0 + (FSRS5_FACTOR * t) / stability, -FSRS5_DECAY), 8)


def init_stability(rating: int, weights: List[float] = FSRS5_DEFAULT_WEIGHTS) -> float:
    return clamp(weights[rating - 1], S_MIN, S_MAX)


def init_difficulty(rating: int, weights: List[float] = FSRS5_DEFAULT_WEIGHTS) -> float:
    d = weights[4] - math.exp((rating - 1) * weights[5]) + 1.0
    return clamp(round_to(d, 8), D_MIN, D_MAX)


def linear_damping(delta_d: float, old_d: float) -> float:
    return round_to((delta_d * (10.0 - old_d)) / 9.0, 8)


def mean_reversion(
    init_val: float, current: float, weights: List[float] = FSRS5_DEFAULT_WEIGHTS
) -> float:
    return round_to(weights[7] * init_val + (1.0 - weights[7]) * current, 8)


def next_difficulty(
    difficulty: float, rating: int, weights: List[float] = FSRS5_DEFAULT_WEIGHTS
) -> float:
    delta_d = -weights[6] * (rating - 3)
    next_d = difficulty + linear_damping(delta_d, difficulty)
    return clamp(mean_reversion(init_difficulty(4, weights), next_d, weights), D_MIN, D_MAX)


def next_recall_stability(
    difficulty: float,
    stability: float,
    retrievability: float,
    rating: int,
    weights: List[float] = FSRS5_DEFAULT_WEIGHTS,
) -> float:
    hard_penalty = weights[15] if rating == 2 else 1.0
    easy_bonus = weights[16] if rating == 4 else 1.0
    factor = (
        1.0
        + math.exp(weights[8])
        * (11.0 - difficulty)
        * math.pow(stability, -weights[9])
        * (math.exp((1.0 - retrievability) * weights[10]) - 1.0)
        * hard_penalty
        * easy_bonus
    )
    return round_to(clamp(stability * factor, S_MIN, S_MAX), 8)


def next_forget_stability(
    difficulty: float,
    stability: float,
    retrievability: float,
    weights: List[float] = FSRS5_DEFAULT_WEIGHTS,
) -> float:
    val = (
        weights[11]
        * math.pow(difficulty, -weights[12])
        * (math.pow(stability + 1.0, weights[13]) - 1.0)
        * math.exp((1.0 - retrievability) * weights[14])
    )
    return round_to(clamp(val, S_MIN, S_MAX), 8)


def next_short_term_stability(
    stability: float, rating: int, weights: List[float] = FSRS5_DEFAULT_WEIGHTS
) -> float:
    val = stability * math.exp(weights[17] * (rating - 3 + weights[18]))
    return round_to(clamp(val, S_MIN, S_MAX), 8)


def next_interval(stability: float, desired_retention: float = 0.9) -> int:
    r = clamp(desired_retention, 0.7, 0.99)
    modifier = round_to((math.pow(r, 1.0 / -FSRS5_DECAY) - 1.0) / FSRS5_FACTOR, 8)
    return max(round(stability * modifier), 1)


def compute_fsrs5_next_state(
    stability: float,
    difficulty: float,
    elapsed_days: float,
    rating: int,
    enable_short_term: bool = True,
) -> Dict[str, float]:
    if stability <= 0.0 and difficulty <= 0.0:
        return {
            "stability": init_stability(rating),
            "difficulty": init_difficulty(rating),
            "retrievability": 1.0,
        }

    t = max(0.0, elapsed_days)
    r = forgetting_curve(t, stability)

    if t == 0.0 and enable_short_term:
        new_s = next_short_term_stability(stability, rating)
    elif rating == 1:
        s_after_fail = next_forget_stability(difficulty, stability, r)
        w17 = FSRS5_DEFAULT_WEIGHTS[17] if enable_short_term else 0.0
        w18 = FSRS5_DEFAULT_WEIGHTS[18] if enable_short_term else 0.0
        next_s_min = stability / math.exp(w17 * w18)
        new_s = clamp(round_to(next_s_min, 8), S_MIN, s_after_fail)
    else:
        new_s = next_recall_stability(difficulty, stability, r, rating)

    new_d = next_difficulty(difficulty, rating)
    return {
        "stability": round_to(new_s, 6),
        "difficulty": round_to(new_d, 6),
        "retrievability": round_to(r, 6),
    }


# ---------------------------------------------------------------------------
# Chinese Notes -> Flashcards Offline Parser
# ---------------------------------------------------------------------------

CLOZE_RE = re.compile(r"\{\{c\d+::[^}]+?\}\}")
HEADING_RE = re.compile(r"^#{1,4}\s+(.+)$")
QA_Q_RE = re.compile(r"^(?:问|Q|Question)[：:]\s*(.+)$", re.IGNORECASE)
QA_A_RE = re.compile(r"^(?:答|A|Answer)[：:]\s*(.+)$", re.IGNORECASE)
KV_RE = re.compile(r"^([^：:—–-]{2,28})(?:[：:]|\s+[—–-]\s+)(.{4,})$")
BOLD_RE = re.compile(r"\*\*([^*]{2,36})\*\*")
QUOTE_RE = re.compile(r"[「“《]([^」”》]{2,28})[」”》]")
DEF_RE = re.compile(r"^(.{2,24}?)(是指|称为|定义为|的核心是|本质是|包括|由)(.{4,})$")
ENTITY_RE = re.compile(r"([A-Z]{2,}[A-Za-z0-9-]*|\d{3,4}年|\d+(?:\.\d+)?%)")
SENTENCE_SPLIT_RE = re.compile(r"(?<=[。！？!?；;])")


def _clean_prefix(line: str) -> str:
    return re.sub(r"^[\s\-*•·\d.、()（）]+", "", line).strip()


def _sentence_to_cloze(sentence: str) -> Optional[Dict[str, str]]:
    s = sentence.strip()
    if len(s) < 8:
        return None
    if CLOZE_RE.search(s):
        plain = re.sub(r"\{\{c\d+::([^}:]+)(?:::[^}]+)?\}\}", r"\1", s)
        return {"front": s, "back": plain}

    bolds = BOLD_RE.findall(s)
    if bolds:
        counter = 0

        def _repl(match: re.Match[str]) -> str:
            nonlocal counter
            counter += 1
            return f"{{{{c{counter}::{match.group(1).strip()}}}}}"

        return {"front": BOLD_RE.sub(_repl, s), "back": "、".join(b.strip() for b in bolds)}

    quote = QUOTE_RE.search(s)
    if quote:
        kw = quote.group(1).strip()
        return {"front": s.replace(quote.group(0), f"{{{{c1::{kw}}}}}", 1), "back": kw}

    kv = re.match(r"^([^：:]{2,26})[：:]\s*(.{4,})$", s)
    if kv:
        term = kv.group(1).strip()
        desc = kv.group(2).strip()
        return {"front": f"{{{{c1::{term}}}}}：{desc}", "back": term}

    dfn = DEF_RE.match(s)
    if dfn:
        subj, verb, rest = dfn.group(1).strip(), dfn.group(2), dfn.group(3).strip()
        core = rest.rstrip("。；;！!？?")
        if len(core) <= 36:
            return {"front": f"{subj}{verb}{{{{c1::{core}}}}}。", "back": core}
        return {"front": f"{{{{c1::{subj}}}}}{verb}{rest}", "back": subj}

    ent = ENTITY_RE.search(s)
    if ent:
        target = ent.group(1)
        return {"front": s.replace(target, f"{{{{c1::{target}}}}}", 1), "back": target}

    return None


def generate_cards_from_notes(
    source_notes: str,
    mode: Literal["auto", "qa", "cloze"] = "auto",
    max_cards: int = 30,
) -> List[Dict[str, object]]:
    text = source_notes.replace("\r\n", "\n").strip()
    if not text:
        return []

    results: List[Dict[str, object]] = []
    seen: set[str] = set()

    def push_card(card_type: str, front: str, back: str, tags: List[str]) -> None:
        f = front.strip()
        b = back.strip()
        if not f or not b or len(results) >= max_cards:
            return
        key = f"{card_type}:{f.lower()}"
        if key in seen:
            return
        seen.add(key)
        results.append(
            {
                "type": card_type,
                "front": f,
                "back": b,
                "tags": tags,
            }
        )

    lines = text.split("\n")
    current_heading = ""
    pending_question: Optional[str] = None
    i = 0

    while i < len(lines):
        line = lines[i].strip()
        i += 1
        if not line:
            continue

        h_match = HEADING_RE.match(line)
        if h_match:
            current_heading = h_match.group(1).strip()
            body: List[str] = []
            j = i
            while j < len(lines):
                nxt = lines[j].strip()
                if not nxt:
                    if body:
                        break
                    j += 1
                    continue
                if HEADING_RE.match(nxt) or re.match(r"^(?:[-*•]\s+|\d+[.、]\s+)", nxt):
                    break
                body.append(nxt)
                j += 1
            if body and mode != "cloze":
                joined = " ".join(body)
                if len(joined) >= 8:
                    push_card(
                        "qa",
                        f"请简述「{current_heading}」的核心要点？",
                        joined,
                        [current_heading[:12]],
                    )
                    i = j
            continue

        q_match = QA_Q_RE.match(line)
        if q_match:
            pending_question = q_match.group(1).strip()
            continue

        a_match = QA_A_RE.match(line)
        if a_match and pending_question:
            ans = a_match.group(1).strip()
            tag_list = [current_heading[:12]] if current_heading else ["笔记提炼"]
            if mode == "cloze":
                push_card("cloze", f"{pending_question} — {{{{c1::{ans}}}}}", ans, tag_list)
            else:
                push_card("qa", pending_question, ans, tag_list)
            pending_question = None
            continue

        if CLOZE_RE.search(line):
            plain = re.sub(r"\{\{c\d+::([^}:]+)(?:::[^}]+)?\}\}", r"\1", line).strip()
            tag_list = [current_heading[:12]] if current_heading else ["挖空卡"]
            push_card("cloze", _clean_prefix(line), plain, tag_list)
            continue

        cleaned = _clean_prefix(line)
        if len(cleaned) < 6:
            continue

        kv_match = KV_RE.match(cleaned)
        if kv_match:
            term = kv_match.group(1).strip()
            desc = kv_match.group(2).strip()
            tag_list = [current_heading[:12]] if current_heading else ["概念速记"]
            if mode == "cloze":
                push_card("cloze", f"{{{{c1::{term}}}}}：{desc}", term, tag_list)
            elif mode == "qa":
                push_card("qa", f"什么是「{term}」？", desc, tag_list)
            else:
                if len(results) % 2 == 0:
                    push_card("qa", f"「{term}」的含义与核心要点是什么？", desc, tag_list)
                else:
                    push_card("cloze", f"{{{{c1::{term}}}}}：{desc}", term, tag_list)
            continue

        for sentence in SENTENCE_SPLIT_RE.split(cleaned):
            sent = sentence.strip()
            if len(sent) < 10 or len(results) >= max_cards:
                continue
            cloze_item = _sentence_to_cloze(sent)
            tag_list = [current_heading[:12]] if current_heading else ["正文拆解"]
            if cloze_item and mode in ("cloze", "auto"):
                push_card("cloze", cloze_item["front"], cloze_item["back"], tag_list)
            else:
                topic = re.split(r"[，,。；;]", sent)[0][:18] or "以下知识点"
                push_card("qa", f"关于「{topic}」，请回忆其关键内容：", sent, tag_list)

    return results


# ---------------------------------------------------------------------------
# Pydantic Schemas & FastAPI Application
# ---------------------------------------------------------------------------


class PresetCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    description: str = Field(default="", max_length=240)
    mode: Literal["auto", "qa", "cloze"] = "auto"
    desired_retention: float = Field(default=0.90, ge=0.70, le=0.99)


class PresetItem(PresetCreate):
    id: str
    created_at: str


class FsrsScheduleRequest(BaseModel):
    stability: float = Field(default=0.0, ge=0.0, le=36500.0)
    difficulty: float = Field(default=0.0, ge=0.0, le=10.0)
    elapsed_days: float = Field(default=0.0, ge=0.0, le=36500.0)
    desired_retention: float = Field(default=0.90, ge=0.70, le=0.99)
    enable_short_term: bool = True


class CardGenerateRequest(BaseModel):
    source_notes: str = Field(..., min_length=1)
    mode: Literal["auto", "qa", "cloze"] = "auto"
    max_cards: int = Field(default=30, ge=1, le=100)


class JobCreateRequest(BaseModel):
    deck_name: str = Field(..., min_length=1, max_length=100)
    source_notes: str = Field(..., min_length=1)
    mode: Literal["auto", "qa", "cloze"] = "auto"
    max_cards: int = Field(default=30, ge=1, le=100)
    desired_retention: float = Field(default=0.90, ge=0.70, le=0.99)


class BatchCreateRequest(BaseModel):
    items: List[JobCreateRequest] = Field(..., min_length=1, max_length=20)


app = FastAPI(title="SuperAI 记忆闪卡官本地服务", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

START_TIME = time.time()

PRESETS_STORE: Dict[str, PresetItem] = {}
JOBS_STORE: Dict[str, Dict[str, object]] = {}


def _seed_default_presets() -> None:
    if PRESETS_STORE:
        return
    now_iso = datetime.now(timezone.utc).isoformat()
    defaults = [
        PresetItem(
            id="preset-balanced",
            name="常规均衡记忆（90%）",
            description="兼顾长期保留与每日复习负担的标准 FSRS-5 配置",
            mode="auto",
            desired_retention=0.90,
            created_at=now_iso,
        ),
        PresetItem(
            id="preset-exam-sprint",
            name="考前高频冲刺（95%）",
            description="提高目标保留率，适合考试前 30 天高强度巩固",
            mode="cloze",
            desired_retention=0.95,
            created_at=now_iso,
        ),
    ]
    for item in defaults:
        PRESETS_STORE[item.id] = item


_seed_default_presets()


@app.get("/api/health")
def get_health() -> Dict[str, object]:
    return {
        "status": "ok",
        "service": "superai-35-fsrs-flashcards",
        "engine": "fsrs-5",
        "uptime_seconds": round(time.time() - START_TIME, 2),
        "presets_count": len(PRESETS_STORE),
        "jobs_count": len(JOBS_STORE),
    }


@app.get("/api/presets")
def list_presets() -> Dict[str, object]:
    return {"presets": [p.model_dump() for p in PRESETS_STORE.values()]}


@app.post("/api/presets", status_code=201)
def create_preset(payload: PresetCreate) -> Dict[str, object]:
    preset_id = f"preset-{uuid.uuid4().hex[:8]}"
    item = PresetItem(
        id=preset_id,
        name=payload.name.strip(),
        description=payload.description.strip(),
        mode=payload.mode,
        desired_retention=payload.desired_retention,
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    PRESETS_STORE[preset_id] = item
    return {"preset": item.model_dump()}


@app.delete("/api/presets/{preset_id}")
def delete_preset(preset_id: str) -> Dict[str, object]:
    if preset_id not in PRESETS_STORE:
        raise HTTPException(status_code=404, detail="未找到指定预设")
    deleted = PRESETS_STORE.pop(preset_id)
    return {"deleted": deleted.id}


@app.post("/api/fsrs/schedule")
def schedule_fsrs(payload: FsrsScheduleRequest) -> Dict[str, object]:
    now = datetime.now(timezone.utc)
    is_new = payload.stability == 0.0 and payload.difficulty == 0.0
    retrievability_now = (
        1.0
        if is_new
        else forgetting_curve(payload.elapsed_days, payload.stability)
    )

    states: Dict[int, Dict[str, float]] = {
        r: compute_fsrs5_next_state(
            stability=payload.stability,
            difficulty=payload.difficulty,
            elapsed_days=payload.elapsed_days,
            rating=r,
            enable_short_term=payload.enable_short_term,
        )
        for r in (1, 2, 3, 4)
    }

    hard_days = max(1, next_interval(states[2]["stability"], payload.desired_retention))
    good_days = max(
        next_interval(states[3]["stability"], payload.desired_retention), hard_days
    )
    easy_days = max(
        next_interval(states[4]["stability"], payload.desired_retention), good_days + 1
    )

    days_map = {1: 0, 2: hard_days, 3: good_days, 4: easy_days}
    schedules: Dict[str, Dict[str, object]] = {}

    for rating in (1, 2, 3, 4):
        st = states[rating]
        scheduled_days = days_map[rating]
        due_dt = (
            now + timedelta(minutes=10)
            if rating == 1
            else now + timedelta(days=scheduled_days)
        )
        schedules[RATING_NAMES[rating]] = {
            "rating": rating,
            "rating_name": RATING_NAMES[rating],
            "stability": st["stability"],
            "difficulty": st["difficulty"],
            "retrievability": st["retrievability"],
            "scheduled_days": scheduled_days,
            "due": due_dt.isoformat(),
        }

    base_s = payload.stability if payload.stability > 0 else states[3]["stability"]
    curve = [
        {"day": d, "retrievability": forgetting_curve(float(d), base_s)}
        for d in range(0, 31, 5)
    ]

    return {
        "engine": "fsrs-5",
        "desired_retention": payload.desired_retention,
        "current_retrievability": retrievability_now,
        "schedules": schedules,
        "forgetting_curve": curve,
    }


@app.post("/api/cards/generate")
def generate_cards(payload: CardGenerateRequest) -> Dict[str, object]:
    cards = generate_cards_from_notes(
        source_notes=payload.source_notes,
        mode=payload.mode,
        max_cards=payload.max_cards,
    )
    return {
        "count": len(cards),
        "mode": payload.mode,
        "cards": cards,
    }


def _run_job_record(payload: JobCreateRequest) -> Dict[str, object]:
    job_id = f"job-{uuid.uuid4().hex[:10]}"
    now_iso = datetime.now(timezone.utc).isoformat()
    cards = generate_cards_from_notes(
        source_notes=payload.source_notes,
        mode=payload.mode,
        max_cards=payload.max_cards,
    )
    init_good_s = init_stability(3)
    init_good_d = init_difficulty(3)
    first_interval = next_interval(init_good_s, payload.desired_retention)

    record: Dict[str, object] = {
        "id": job_id,
        "deck_name": payload.deck_name,
        "status": "completed",
        "progress": 100,
        "mode": payload.mode,
        "desired_retention": payload.desired_retention,
        "generated_count": len(cards),
        "cards": cards,
        "initial_good_preview": {
            "stability": init_good_s,
            "difficulty": init_good_d,
            "scheduled_days": first_interval,
        },
        "created_at": now_iso,
        "updated_at": now_iso,
    }
    JOBS_STORE[job_id] = record
    return record


@app.get("/api/jobs")
def list_jobs() -> Dict[str, object]:
    return {"jobs": list(JOBS_STORE.values())}


@app.post("/api/jobs", status_code=201)
def create_job(payload: JobCreateRequest) -> Dict[str, object]:
    record = _run_job_record(payload)
    return {"job": record}


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str) -> Dict[str, object]:
    if job_id not in JOBS_STORE:
        raise HTTPException(status_code=404, detail="未找到指定任务")
    return {"job": JOBS_STORE[job_id]}


@app.post("/api/jobs/{job_id}/cancel")
def cancel_job(job_id: str) -> Dict[str, object]:
    if job_id not in JOBS_STORE:
        raise HTTPException(status_code=404, detail="未找到指定任务")
    job = JOBS_STORE[job_id]
    job["status"] = "cancelled"
    job["updated_at"] = datetime.now(timezone.utc).isoformat()
    return {"job": job}


@app.post("/api/batch", status_code=201)
def create_batch(payload: BatchCreateRequest) -> Dict[str, object]:
    batch_id = f"batch-{uuid.uuid4().hex[:8]}"
    created_jobs = [_run_job_record(item) for item in payload.items]
    return {
        "batch_id": batch_id,
        "count": len(created_jobs),
        "jobs": created_jobs,
    }
