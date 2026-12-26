from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BRIDGE_DIR = Path(__file__).resolve().parents[1]
if str(BRIDGE_DIR) not in sys.path:
    sys.path.insert(0, str(BRIDGE_DIR))

from server import app  # noqa: E402

client = TestClient(app)


def test_health_endpoint() -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["engine"] == "fsrs-5"


def test_presets_crud() -> None:
    list_before = client.get("/api/presets")
    assert list_before.status_code == 200
    assert len(list_before.json()["presets"]) >= 2

    created = client.post(
        "/api/presets",
        json={
            "name": "医学术语精记",
            "description": "93% 保留率挖空强化",
            "mode": "cloze",
            "desired_retention": 0.93,
        },
    )
    assert created.status_code == 201
    preset_id = created.json()["preset"]["id"]

    deleted = client.delete(f"/api/presets/{preset_id}")
    assert deleted.status_code == 200
    assert deleted.json()["deleted"] == preset_id

    missing = client.delete(f"/api/presets/{preset_id}")
    assert missing.status_code == 404


def test_fsrs5_schedule_monotonicity_new_and_review() -> None:
    # 1. New card monotonicity
    new_resp = client.post(
        "/api/fsrs/schedule",
        json={
            "stability": 0.0,
            "difficulty": 0.0,
            "elapsed_days": 0.0,
            "desired_retention": 0.90,
        },
    )
    assert new_resp.status_code == 200
    sched = new_resp.json()["schedules"]

    assert sched["Again"]["stability"] < sched["Hard"]["stability"]
    assert sched["Hard"]["stability"] < sched["Good"]["stability"]
    assert sched["Good"]["stability"] < sched["Easy"]["stability"]

    assert sched["Again"]["difficulty"] > sched["Hard"]["difficulty"]
    assert sched["Hard"]["difficulty"] > sched["Good"]["difficulty"]
    assert sched["Good"]["difficulty"] > sched["Easy"]["difficulty"]

    assert sched["Again"]["scheduled_days"] == 0
    assert sched["Hard"]["scheduled_days"] <= sched["Good"]["scheduled_days"]
    assert sched["Good"]["scheduled_days"] < sched["Easy"]["scheduled_days"]

    # 2. Review card monotonicity
    rev_resp = client.post(
        "/api/fsrs/schedule",
        json={
            "stability": 6.0,
            "difficulty": 5.2,
            "elapsed_days": 6.0,
            "desired_retention": 0.90,
        },
    )
    assert rev_resp.status_code == 200
    rev_sched = rev_resp.json()["schedules"]
    assert rev_sched["Again"]["stability"] < rev_sched["Hard"]["stability"]
    assert rev_sched["Hard"]["stability"] < rev_sched["Good"]["stability"]
    assert rev_sched["Good"]["stability"] < rev_sched["Easy"]["stability"]

    # 3. Higher desired retention yields shorter or equal interval
    high_r = client.post(
        "/api/fsrs/schedule",
        json={
            "stability": 12.0,
            "difficulty": 5.0,
            "elapsed_days": 10.0,
            "desired_retention": 0.96,
        },
    ).json()["schedules"]["Good"]["scheduled_days"]
    low_r = client.post(
        "/api/fsrs/schedule",
        json={
            "stability": 12.0,
            "difficulty": 5.0,
            "elapsed_days": 10.0,
            "desired_retention": 0.82,
        },
    ).json()["schedules"]["Good"]["scheduled_days"]
    assert high_r <= low_r

    # 4. Forgetting curve decreases monotonically with days
    curve = rev_resp.json()["forgetting_curve"]
    for idx in range(1, len(curve)):
        assert curve[idx]["retrievability"] < curve[idx - 1]["retrievability"]


def test_cards_generate_chinese_qa_and_cloze() -> None:
    sample_notes = """# 计算机网络
## TCP 拥塞控制
TCP 拥塞控制包含慢启动、拥塞避免、快重传与快恢复四个阶段。
- DNS 协议：负责将人类可读的域名解析为对应的 IP 地址。
- 死锁条件包括**互斥**与**循环等待**。
问：HTTP/2 的核心优化是什么？
答：引入二进制分帧与多路复用，减少队头阻塞。
"""
    auto_resp = client.post(
        "/api/cards/generate",
        json={"source_notes": sample_notes, "mode": "auto", "max_cards": 20},
    )
    assert auto_resp.status_code == 200
    cards = auto_resp.json()["cards"]
    assert len(cards) >= 3
    assert any(c["type"] == "qa" for c in cards)
    assert any(c["type"] == "cloze" for c in cards)

    cloze_resp = client.post(
        "/api/cards/generate",
        json={"source_notes": sample_notes, "mode": "cloze", "max_cards": 10},
    )
    assert cloze_resp.status_code == 200
    cloze_cards = cloze_resp.json()["cards"]
    assert len(cloze_cards) >= 2
    assert all("{{c" in c["front"] for c in cloze_cards)


def test_jobs_and_batch_endpoints() -> None:
    job_resp = client.post(
        "/api/jobs",
        json={
            "deck_name": "数据结构速记",
            "source_notes": "二叉树：每个节点最多有两个子节点的树形结构。\n问：快速排序平均复杂度？\n答：O(n log n)。",
            "mode": "auto",
            "max_cards": 10,
            "desired_retention": 0.90,
        },
    )
    assert job_resp.status_code == 201
    job = job_resp.json()["job"]
    assert job["status"] == "completed"
    assert job["generated_count"] >= 2

    fetched = client.get(f"/api/jobs/{job['id']}")
    assert fetched.status_code == 200
    assert fetched.json()["job"]["id"] == job["id"]

    cancelled = client.post(f"/api/jobs/{job['id']}/cancel")
    assert cancelled.status_code == 200
    assert cancelled.json()["job"]["status"] == "cancelled"

    batch_resp = client.post(
        "/api/batch",
        json={
            "items": [
                {
                    "deck_name": "牌组甲",
                    "source_notes": "栈：后进先出（LIFO）的线性表结构。",
                    "mode": "qa",
                },
                {
                    "deck_name": "牌组乙",
                    "source_notes": "队列：先进先出（FIFO）的线性表结构。",
                    "mode": "cloze",
                },
            ]
        },
    )
    assert batch_resp.status_code == 201
    batch_body = batch_resp.json()
    assert batch_body["count"] == 2
    assert len(batch_body["jobs"]) == 2
