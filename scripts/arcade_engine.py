#!/usr/bin/env python3
"""
Interactive GitHub Profile Arcade Engine for @ArsinShaabani.

Powers three GitHub-native interactive widgets via GitHub Issues + Actions:
  1. Community 2048 Game        (issues titled: 2048|move|<dir> or 2048|new)
  2. Live Community Build Poll  (issues titled: poll|vote|<1-4>)
  3. Visitor Terminal Guestbook (issues titled: guestbook|<message> or guestbook|sign)

Pure Python standard library — zero external dependencies.
"""

from __future__ import annotations

import argparse
import html
import json
import os
import random
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_FILE = ROOT_DIR / "data" / "arcade_state.json"
ASSETS_DIR = ROOT_DIR / "assets"

POLL_OPTIONS = [
    {
        "id": "1",
        "title": "AIOS v2 — Multi-Agent Edge AI & Voice",
        "sub": "Go · Local LLMs · Semantic Memory · Raspberry Pi",
        "color": "#A855F7",
        "color2": "#7C3AED",
    },
    {
        "id": "2",
        "title": "ArsinWRT — More Router Builds & PXE Tools",
        "sub": "Linux 6.18 · OpenWrt · Dual-Band Wi-Fi · Netboot",
        "color": "#38BDF8",
        "color2": "#0284C7",
    },
    {
        "id": "3",
        "title": "SurfaceRT_OS — GPU & Touch Wireless Display",
        "sub": "Pure C · ARM UEFI · Tegra 3/4 Bare-Metal",
        "color": "#10B981",
        "color2": "#059669",
    },
    {
        "id": "4",
        "title": "PromptSeal — Agentic Eval & RLVR Suite",
        "sub": "Python · PyPI · GRPO · Deterministic Verification",
        "color": "#F59E0B",
        "color2": "#D97706",
    },
]

TILE_STYLES: dict[int, tuple[str, str, str, int]] = {
    # value: (fill, stroke, text_color, font_size)
    0: ("#11192C", "#1E293B", "#334155", 24),
    2: ("#1E293B", "#334155", "#E2E8F0", 28),
    4: ("#1E3A5F", "#38BDF8", "#E0F2FE", 28),
    8: ("#0E7490", "#22D3EE", "#FFFFFF", 28),
    16: ("#4338CA", "#818CF8", "#FFFFFF", 26),
    32: ("#6D28D9", "#A78BFA", "#FFFFFF", 26),
    64: ("#A21CAF", "#E879F9", "#FFFFFF", 26),
    128: ("#BE185D", "#F472B6", "#FFFFFF", 23),
    256: ("#C2410C", "#FB923C", "#FFFFFF", 23),
    512: ("#B45309", "#FBBF24", "#FFFFFF", 23),
    1024: ("#047857", "#34D399", "#FFFFFF", 19),
    2048: ("url(#tile2048)", "#FDE047", "#0F172A", 19),
}

DIR_ARROWS = {
    "up": "↑ UP",
    "down": "↓ DOWN",
    "left": "← LEFT",
    "right": "→ RIGHT",
    "new": "↻ NEW",
}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")


def utc_today() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def esc(text: str) -> str:
    return html.escape(str(text), quote=True)


def truncate(text: str, max_len: int) -> str:
    text = text.strip()
    if len(text) <= max_len:
        return text
    return text[: max_len - 1].rstrip() + "…"


# ---------------------------------------------------------------------------
# 2048 Core Game Logic
# ---------------------------------------------------------------------------

def empty_cells(board: list[list[int]]) -> list[tuple[int, int]]:
    return [(r, c) for r in range(4) for c in range(4) if board[r][c] == 0]


def spawn_tile(board: list[list[int]], rng: random.Random | None = None) -> list[int] | None:
    cells = empty_cells(board)
    if not cells:
        return None
    r_gen = rng or random
    r, c = r_gen.choice(cells)
    board[r][c] = 4 if r_gen.random() < 0.1 else 2
    return [r, c]


def slide_line_left(line: list[int]) -> tuple[list[int], int]:
    """Slide a 4-element row left and merge equal adjacent tiles once."""
    non_zero = [v for v in line if v != 0]
    merged: list[int] = []
    gained = 0
    i = 0
    while i < len(non_zero):
        if i + 1 < len(non_zero) and non_zero[i] == non_zero[i + 1]:
            val = non_zero[i] * 2
            merged.append(val)
            gained += val
            i += 2
        else:
            merged.append(non_zero[i])
            i += 1
    while len(merged) < 4:
        merged.append(0)
    return merged, gained


def move_board(board: list[list[int]], direction: str) -> tuple[list[list[int]], int, bool]:
    """Apply a 2048 move. Returns (new_board, points_gained, changed)."""
    d = direction.lower().strip()
    if d not in ("left", "right", "up", "down"):
        raise ValueError(f"Invalid direction: {direction}")

    new_board = [row[:] for row in board]
    total_gain = 0

    if d == "left":
        for r in range(4):
            new_board[r], gain = slide_line_left(new_board[r])
            total_gain += gain
    elif d == "right":
        for r in range(4):
            rev, gain = slide_line_left(list(reversed(new_board[r])))
            new_board[r] = list(reversed(rev))
            total_gain += gain
    elif d == "up":
        for c in range(4):
            col = [new_board[r][c] for r in range(4)]
            slid, gain = slide_line_left(col)
            total_gain += gain
            for r in range(4):
                new_board[r][c] = slid[r]
    elif d == "down":
        for c in range(4):
            col = [new_board[r][c] for r in range(3, -1, -1)]
            slid, gain = slide_line_left(col)
            total_gain += gain
            for idx, r in enumerate(range(3, -1, -1)):
                new_board[r][c] = slid[idx]

    changed = new_board != board
    return new_board, total_gain, changed


def has_valid_moves(board: list[list[int]]) -> bool:
    for r in range(4):
        for c in range(4):
            if board[r][c] == 0:
                return True
            if c + 1 < 4 and board[r][c] == board[r][c + 1]:
                return True
            if r + 1 < 4 and board[r][c] == board[r + 1][c]:
                return True
    return False


def max_tile(board: list[list[int]]) -> int:
    return max(max(row) for row in board)


def create_initial_state() -> dict[str, Any]:
    """Create a fresh, mathematically authentic initial arcade state."""
    rng = random.Random(204842)
    board = [[0] * 4 for _ in range(4)]
    spawn_tile(board, rng)
    spawn_tile(board, rng)

    # Play real opening moves so the board immediately looks vibrant & inviting
    score = 0
    moves = 0
    last_spawn = None
    last_dir = "right"
    opening_seq = (
        "right", "down", "right", "down", "left", "down",
        "right", "down", "left", "down", "right", "up", "right", "down",
    )
    for direction in opening_seq:
        nb, gain, changed = move_board(board, direction)
        if changed:
            board = nb
            score += gain
            moves += 1
            last_dir = direction
            last_spawn = spawn_tile(board, rng)

    top_tile = max_tile(board)
    return {
        "game_2048": {
            "board": board,
            "score": score,
            "best_score": score,
            "moves": moves,
            "games_played": 1,
            "best_tile": top_tile,
            "status": "playing",
            "last_move": last_dir,
            "last_player": "ArsinShaabani",
            "last_spawn": last_spawn,
            "updated_at": utc_now_iso(),
            "leaderboard": {
                "ArsinShaabani": {"moves": moves, "points": score}
            },
        },
        "poll": {
            "question": "What should I build or open-source next?",
            "votes": {},
            "updated_at": utc_now_iso(),
        },
        "guestbook": {
            "entries": [
                {
                    "user": "ArsinShaabani",
                    "message": "System online! Play 2048, vote in the poll, or leave a note!",
                    "date": utc_today(),
                }
            ]
        },
    }


def load_state() -> dict[str, Any]:
    if DATA_FILE.exists():
        with DATA_FILE.open("r", encoding="utf-8") as f:
            return json.load(f)
    state = create_initial_state()
    save_state(state)
    return state


def save_state(state: dict[str, Any]) -> None:
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    with DATA_FILE.open("w", encoding="utf-8") as f:
        json.dump(state, f, indent=2, ensure_ascii=False)
        f.write("\n")


# ---------------------------------------------------------------------------
# SVG Renderers (100% Pure SVG + CSS Keyframes — GitHub Camo Safe)
# ---------------------------------------------------------------------------

def render_game_2048_svg(game: dict[str, Any]) -> str:
    board: list[list[int]] = game["board"]
    score = int(game["score"])
    best_score = int(game["best_score"])
    moves = int(game["moves"])
    games_played = int(game.get("games_played", 1))
    current_max = max_tile(board)
    status = game.get("status", "playing")
    last_move = DIR_ARROWS.get(game.get("last_move", "new"), "READY")
    last_player = truncate(game.get("last_player", "ArsinShaabani"), 18)
    last_spawn = game.get("last_spawn")
    leaderboard: dict[str, dict[str, int]] = game.get("leaderboard", {})

    if status == "game_over":
        pill_bg, pill_stroke, pill_dot, pill_text = "#3B1221", "#F43F5E", "#FB7185", "GAME OVER"
    elif status == "won":
        pill_bg, pill_stroke, pill_dot, pill_text = "#362B0B", "#FACC15", "#FDE047", "2048 VICTORY"
    else:
        pill_bg, pill_stroke, pill_dot, pill_text = "#0B2E26", "#10B981", "#34D399", "LIVE BOARD"

    # Build 4x4 tile elements
    board_x, board_y = 28, 72
    tile_size, gap, pad = 68, 8, 12
    board_dim = pad * 2 + tile_size * 4 + gap * 3  # 320

    tiles_svg: list[str] = []
    for r in range(4):
        for c in range(4):
            val = board[r][c]
            tx = board_x + pad + c * (tile_size + gap)
            ty = board_y + pad + r * (tile_size + gap)
            fill, stroke, text_col, fsize = TILE_STYLES.get(
                val, ("url(#tile2048)", "#FDE047", "#0F172A", 17)
            )
            is_spawn = (
                isinstance(last_spawn, list)
                and len(last_spawn) == 2
                and last_spawn[0] == r
                and last_spawn[1] == c
                and val > 0
            )
            stroke_w = "2.2" if is_spawn else "1.2"
            extra_cls = ' class="spawn-tile"' if is_spawn else ""

            tiles_svg.append(
                f'  <rect x="{tx}" y="{ty}" width="{tile_size}" height="{tile_size}" '
                f'rx="10" fill="{fill}" stroke="{stroke}" stroke-width="{stroke_w}"{extra_cls}/>'
            )
            if val > 0:
                tiles_svg.append(
                    f'  <text x="{tx + tile_size / 2:.1f}" y="{ty + tile_size / 2 + fsize * 0.35:.1f}" '
                    f'text-anchor="middle" fill="{text_col}" font-family="\'JetBrains Mono\', ui-monospace, SFMono-Regular, Menlo, monospace" '
                    f'font-size="{fsize}" font-weight="800">{val}</text>'
                )
            else:
                tiles_svg.append(
                    f'  <circle cx="{tx + tile_size / 2:.1f}" cy="{ty + tile_size / 2:.1f}" r="2.2" fill="#1E293B"/>'
                )

    # Top 4 leaderboard rows
    ranked = sorted(
        leaderboard.items(),
        key=lambda kv: (kv[1].get("points", 0), kv[1].get("moves", 0)),
        reverse=True,
    )[:4]

    medals = [("#FACC15", "01"), ("#CBD5E1", "02"), ("#F59E0B", "03"), ("#64748B", "04")]
    lb_svg: list[str] = []
    lb_start_y = 266
    for idx, (uname, stats) in enumerate(ranked):
        ry = lb_start_y + idx * 27
        m_col, m_num = medals[idx]
        pts = stats.get("points", 0)
        mvs = stats.get("moves", 0)
        safe_u = esc(truncate(f"@{uname}", 20))
        lb_svg.append(
            f'  <rect x="392" y="{ry - 14}" width="444" height="22" rx="6" fill="#0F172A" opacity="0.72"/>'
            f'  <text x="404" y="{ry}" fill="{m_col}" font-family="ui-monospace, Menlo, monospace" font-size="11" font-weight="700">{m_num}</text>'
            f'  <text x="434" y="{ry}" fill="#E2E8F0" font-family="-apple-system, BlinkMacSystemFont, \'Segoe UI\', sans-serif" font-size="12" font-weight="600">{safe_u}</text>'
            f'  <text x="724" y="{ry}" text-anchor="end" fill="#94A3B8" font-family="ui-monospace, Menlo, monospace" font-size="11">{mvs} mv</text>'
            f'  <text x="824" y="{ry}" text-anchor="end" fill="#38BDF8" font-family="ui-monospace, Menlo, monospace" font-size="11.5" font-weight="700">+{pts} pts</text>'
        )

    if not ranked:
        lb_svg.append(
            '  <text x="614" y="305" text-anchor="middle" fill="#64748B" '
            'font-family="-apple-system, BlinkMacSystemFont, \'Segoe UI\', sans-serif" font-size="12">'
            'Make the first move to claim #1!</text>'
        )

    return f'''<svg width="880" height="416" viewBox="0 0 880 416" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Interactive Community 2048 Game Board">
  <defs>
    <linearGradient id="bg2048" x1="0" y1="0" x2="880" y2="416" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#070C18"/>
      <stop offset="55%" stop-color="#0D1528"/>
      <stop offset="100%" stop-color="#091122"/>
    </linearGradient>
    <linearGradient id="topBar" x1="0" y1="0" x2="880" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#6366F1"/>
      <stop offset="50%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#10B981"/>
    </linearGradient>
    <linearGradient id="tile2048" x1="0" y1="0" x2="68" y2="68" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FDE047"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </linearGradient>
    <clipPath id="cardClip2048">
      <rect width="880" height="416" rx="18"/>
    </clipPath>
  </defs>
  <style>
    @keyframes pulseDot {{
      0%, 100% {{ opacity: 1; }}
      50% {{ opacity: 0.35; }}
    }}
    @keyframes spawnGlow {{
      0%, 100% {{ stroke-opacity: 1; }}
      50% {{ stroke-opacity: 0.4; }}
    }}
    .live-dot {{ animation: pulseDot 2s ease-in-out infinite; }}
    .spawn-tile {{ animation: spawnGlow 1.8s ease-in-out infinite; }}
  </style>

  <g clip-path="url(#cardClip2048)">
    <rect width="880" height="416" fill="url(#bg2048)"/>
    <rect width="880" height="3.5" fill="url(#topBar)"/>
    <circle cx="140" cy="40" r="140" fill="#4F46E5" opacity="0.08"/>
    <circle cx="780" cy="370" r="160" fill="#06B6D4" opacity="0.07"/>
  </g>
  <rect x="0.75" y="0.75" width="878.5" height="414.5" rx="17.5" stroke="#1E293B" stroke-width="1.5"/>

  <!-- Header -->
  <text x="28" y="42" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="18" font-weight="800" letter-spacing="0.4">COMMUNITY 2048 ARCADE</text>

  <rect x="308" y="24" width="118" height="24" rx="12" fill="{pill_bg}" stroke="{pill_stroke}" stroke-width="1"/>
  <circle cx="322" cy="36" r="4" fill="{pill_dot}" class="live-dot"/>
  <text x="333" y="40" fill="{pill_dot}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.5" font-weight="700">{pill_text}</text>

  <text x="852" y="40" text-anchor="end" fill="#64748B" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5">GAME #{games_played} · MOVES: {moves}</text>

  <!-- 4x4 Board Container -->
  <rect x="{board_x}" y="{board_y}" width="{board_dim}" height="{board_dim}" rx="14" fill="#080D1A" stroke="#1E293B" stroke-width="1.4"/>
{chr(10).join(tiles_svg)}

  <!-- Right HUD: Metric Boxes -->
  <rect x="376" y="72" width="148" height="72" rx="12" fill="#0F172A" stroke="#1E293B" stroke-width="1.2"/>
  <text x="392" y="95" fill="#64748B" font-family="ui-monospace, Menlo, monospace" font-size="10.5" font-weight="700" letter-spacing="1">SCORE</text>
  <text x="392" y="130" fill="#38BDF8" font-family="'JetBrains Mono', ui-monospace, Menlo, monospace" font-size="27" font-weight="800">{score}</text>

  <rect x="536" y="72" width="148" height="72" rx="12" fill="#0F172A" stroke="#1E293B" stroke-width="1.2"/>
  <text x="552" y="95" fill="#64748B" font-family="ui-monospace, Menlo, monospace" font-size="10.5" font-weight="700" letter-spacing="1">BEST SCORE</text>
  <text x="552" y="130" fill="#A78BFA" font-family="'JetBrains Mono', ui-monospace, Menlo, monospace" font-size="27" font-weight="800">{best_score}</text>

  <rect x="696" y="72" width="156" height="72" rx="12" fill="#0F172A" stroke="#1E293B" stroke-width="1.2"/>
  <text x="712" y="95" fill="#64748B" font-family="ui-monospace, Menlo, monospace" font-size="10.5" font-weight="700" letter-spacing="1">HIGHEST TILE</text>
  <text x="712" y="130" fill="#34D399" font-family="'JetBrains Mono', ui-monospace, Menlo, monospace" font-size="27" font-weight="800">{current_max}</text>

  <!-- Last Move Banner -->
  <rect x="376" y="158" width="476" height="46" rx="12" fill="#0F172A" stroke="#1E293B" stroke-width="1.2"/>
  <text x="394" y="185" fill="#64748B" font-family="ui-monospace, Menlo, monospace" font-size="11" font-weight="700">LAST MOVE</text>
  <rect x="478" y="169" width="84" height="24" rx="6" fill="#1E293B" stroke="#38BDF8" stroke-width="0.9"/>
  <text x="520" y="185" text-anchor="middle" fill="#38BDF8" font-family="ui-monospace, Menlo, monospace" font-size="11.5" font-weight="700">{esc(last_move)}</text>
  <text x="576" y="185" fill="#94A3B8" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="12.5">by</text>
  <text x="598" y="185" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="13" font-weight="700">@{esc(last_player)}</text>

  <!-- Leaderboard Box -->
  <rect x="376" y="218" width="476" height="174" rx="12" fill="#0B1120" stroke="#1E293B" stroke-width="1.2"/>
  <text x="394" y="241" fill="#94A3B8" font-family="ui-monospace, Menlo, monospace" font-size="11" font-weight="700" letter-spacing="1">TOP COMMUNITY PLAYERS</text>
  <text x="836" y="241" text-anchor="end" fill="#475569" font-family="ui-monospace, Menlo, monospace" font-size="10">RANKED BY POINTS</text>
{chr(10).join(lb_svg)}
  <text x="614" y="381" text-anchor="middle" fill="#64748B" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="11">Click a direction below → submit the pre-filled issue → board updates automatically</text>
</svg>
'''


def render_poll_svg(poll: dict[str, Any]) -> str:
    votes_map: dict[str, str] = poll.get("votes", {})
    counts = {opt["id"]: 0 for opt in POLL_OPTIONS}
    for opt_id in votes_map.values():
        if opt_id in counts:
            counts[opt_id] += 1
    total = sum(counts.values())

    rows_svg: list[str] = []
    start_y = 76
    bar_x = 32
    bar_w = 816

    for idx, opt in enumerate(POLL_OPTIONS):
        y = start_y + idx * 48
        cnt = counts[opt["id"]]
        pct = (cnt / total * 100.0) if total > 0 else 0.0
        fill_w = max(8.0, bar_w * pct / 100.0) if cnt > 0 else 0.0
        pct_str = f"{pct:.0f}%" if total > 0 else "0%"
        cnt_label = f"{cnt} vote" if cnt == 1 else f"{cnt} votes"

        rows_svg.append(
            f'  <rect x="{bar_x}" y="{y}" width="26" height="18" rx="5" fill="{opt["color"]}" opacity="0.18"/>'
            f'  <text x="{bar_x + 13}" y="{y + 13}" text-anchor="middle" fill="{opt["color"]}" font-family="ui-monospace, Menlo, monospace" font-size="10.5" font-weight="800">0{opt["id"]}</text>'
            f'  <text x="{bar_x + 36}" y="{y + 13}" fill="#F1F5F9" font-family="-apple-system, BlinkMacSystemFont, \'Segoe UI\', sans-serif" font-size="13" font-weight="700">{esc(opt["title"])}</text>'
            f'  <text x="{bar_x + 412}" y="{y + 13}" fill="#64748B" font-family="ui-monospace, Menlo, monospace" font-size="10.3">{esc(opt["sub"])}</text>'
            f'  <text x="848" y="{y + 13}" text-anchor="end" fill="{opt["color"]}" font-family="ui-monospace, Menlo, monospace" font-size="12" font-weight="800">{pct_str}  <tspan fill="#64748B" font-weight="500">({cnt_label})</tspan></text>'
            f'  <rect x="{bar_x}" y="{y + 24}" width="{bar_w}" height="10" rx="5" fill="#111A2E" stroke="#1E293B" stroke-width="0.9"/>'
        )
        if fill_w > 0:
            rows_svg.append(
                f'  <rect x="{bar_x}" y="{y + 24}" width="{fill_w:.1f}" height="10" rx="5" fill="url(#pollGrad{opt["id"]})"/>'
            )

    total_badge = f"{total} VOTE" if total == 1 else f"{total} VOTES"
    footer_note = (
        "No votes yet — be the first to steer my next open-source release!"
        if total == 0
        else "1 vote per GitHub user · click any option below to cast or switch your vote"
    )

    grads = "\n".join(
        f'    <linearGradient id="pollGrad{o["id"]}" x1="0" y1="0" x2="1" y2="0">'
        f'<stop offset="0%" stop-color="{o["color2"]}"/><stop offset="100%" stop-color="{o["color"]}"/></linearGradient>'
        for o in POLL_OPTIONS
    )

    return f'''<svg width="880" height="292" viewBox="0 0 880 292" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Community Build Poll">
  <defs>
    <linearGradient id="pollBg" x1="0" y1="0" x2="880" y2="292" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#070C18"/>
      <stop offset="100%" stop-color="#0D162A"/>
    </linearGradient>
    <linearGradient id="pollAccent" x1="0" y1="0" x2="880" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#A855F7"/>
      <stop offset="50%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </linearGradient>
{grads}
    <clipPath id="pollClip">
      <rect width="880" height="292" rx="18"/>
    </clipPath>
  </defs>

  <g clip-path="url(#pollClip)">
    <rect width="880" height="292" fill="url(#pollBg)"/>
    <rect width="880" height="3.5" fill="url(#pollAccent)"/>
  </g>
  <rect x="0.75" y="0.75" width="878.5" height="290.5" rx="17.5" stroke="#1E293B" stroke-width="1.5"/>

  <text x="32" y="39" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="17" font-weight="800">COMMUNITY BUILD POLL</text>
  <text x="32" y="57" fill="#94A3B8" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="12">{esc(poll.get("question", "What should I build or open-source next?"))}</text>

  <rect x="752" y="24" width="96" height="24" rx="12" fill="#131F38" stroke="#38BDF8" stroke-width="1"/>
  <text x="800" y="40" text-anchor="middle" fill="#38BDF8" font-family="ui-monospace, Menlo, monospace" font-size="11" font-weight="700">{total_badge}</text>

{chr(10).join(rows_svg)}

  <text x="440" y="277" text-anchor="middle" fill="#64748B" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="11">{esc(footer_note)}</text>
</svg>
'''


def render_guestbook_svg(guestbook: dict[str, Any]) -> str:
    entries = guestbook.get("entries", [])[:5]
    lines_svg: list[str] = []
    start_y = 104

    for idx, entry in enumerate(entries):
        y = start_y + idx * 26
        date_s = esc(entry.get("date", utc_today()))
        user_s = esc(truncate(entry.get("user", "guest"), 18))
        msg_s = esc(truncate(entry.get("message", ""), 66))
        lines_svg.append(
            f'  <text x="30" y="{y}" font-family="\'JetBrains Mono\', ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12">'
            f'<tspan fill="#64748B">[{date_s}]</tspan> '
            f'<tspan fill="#38BDF8" font-weight="700">@{user_s}</tspan> '
            f'<tspan fill="#818CF8">›</tspan> '
            f'<tspan fill="#E2E8F0">{msg_s}</tspan></text>'
        )

    prompt_y = start_y + len(entries) * 26 + 6
    return f'''<svg width="880" height="260" viewBox="0 0 880 260" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Visitor Terminal Guestbook">
  <defs>
    <linearGradient id="termBg" x1="0" y1="0" x2="880" y2="260" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#060A14"/>
      <stop offset="100%" stop-color="#0B1222"/>
    </linearGradient>
    <clipPath id="termClip">
      <rect width="880" height="260" rx="16"/>
    </clipPath>
  </defs>
  <style>
    @keyframes blinkCur {{
      0%, 49% {{ opacity: 1; }}
      50%, 100% {{ opacity: 0; }}
    }}
    .cursor {{ animation: blinkCur 1.1s step-end infinite; }}
  </style>

  <g clip-path="url(#termClip)">
    <rect width="880" height="260" fill="url(#termBg)"/>
    <!-- Window Title Bar -->
    <rect width="880" height="38" fill="#0F172A"/>
    <line x1="0" y1="38" x2="880" y2="38" stroke="#1E293B" stroke-width="1"/>
  </g>
  <rect x="0.75" y="0.75" width="878.5" height="258.5" rx="15.5" stroke="#1E293B" stroke-width="1.5"/>

  <circle cx="24" cy="19" r="5.5" fill="#F43F5E" opacity="0.85"/>
  <circle cx="42" cy="19" r="5.5" fill="#F59E0B" opacity="0.85"/>
  <circle cx="60" cy="19" r="5.5" fill="#10B981" opacity="0.85"/>
  <text x="440" y="23" text-anchor="middle" fill="#94A3B8" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" font-weight="600">arsin@tehran: ~/visitors.log — LIVE VISITOR SIGNAL LOG</text>

  <text x="30" y="70" font-family="'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12.5">
    <tspan fill="#34D399" font-weight="700">arsin@silicon-cloud</tspan><tspan fill="#64748B">:</tspan><tspan fill="#38BDF8">~</tspan><tspan fill="#94A3B8">$ tail -n 5 /var/log/visitors.log</tspan>
  </text>

{chr(10).join(lines_svg)}

  <text x="30" y="{min(prompt_y, 240)}" font-family="'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12.5">
    <tspan fill="#34D399" font-weight="700">arsin@silicon-cloud</tspan><tspan fill="#64748B">:</tspan><tspan fill="#38BDF8">~</tspan><tspan fill="#94A3B8">$ </tspan><tspan fill="#38BDF8" class="cursor">█</tspan>
  </text>
</svg>
'''


def render_all(state: dict[str, Any]) -> None:
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    (ASSETS_DIR / "game-2048.svg").write_text(
        render_game_2048_svg(state["game_2048"]), encoding="utf-8"
    )
    (ASSETS_DIR / "community-poll.svg").write_text(
        render_poll_svg(state["poll"]), encoding="utf-8"
    )
    (ASSETS_DIR / "guestbook.svg").write_text(
        render_guestbook_svg(state["guestbook"]), encoding="utf-8"
    )


# ---------------------------------------------------------------------------
# Issue Command Processing
# ---------------------------------------------------------------------------

def sanitize_guestbook_message(raw: str) -> str:
    # Strip markdown links/images, HTML tags, newlines, and control characters
    cleaned = re.sub(r"<[^>]+>", "", raw)
    cleaned = re.sub(r"\[([^\]]+)\]\([^\)]+\)", r"\1", cleaned)
    cleaned = re.sub(r"https?://\S+", "", cleaned)
    cleaned = re.sub(r"[\r\n\t]+", " ", cleaned)
    cleaned = re.sub(r"[^\x20-\x7E\u0600-\u06FF\u200C\u2600-\u27BF]", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return truncate(cleaned, 66)


def handle_issue(title: str, body: str, actor: str) -> tuple[bool, str, str]:
    """
    Process a GitHub Issue command.
    Returns (changed_files, reply_markdown, label_name).
    """
    state = load_state()
    parts = [p.strip() for p in title.split("|")]
    cmd = parts[0].lower() if parts else ""
    safe_actor = re.sub(r"[^A-Za-z0-9_-]", "", actor) or "visitor"

    if cmd == "2048":
        action = parts[1].lower() if len(parts) > 1 else ""
        game = state["game_2048"]

        if action == "new":
            board = [[0] * 4 for _ in range(4)]
            spawn_tile(board)
            last_spawn = spawn_tile(board)
            game["board"] = board
            game["score"] = 0
            game["moves"] = 0
            game["games_played"] = int(game.get("games_played", 1)) + 1
            game["status"] = "playing"
            game["last_move"] = "new"
            game["last_player"] = safe_actor
            game["last_spawn"] = last_spawn
            game["updated_at"] = utc_now_iso()
            save_state(state)
            render_all(state)
            return (
                True,
                f"🔄 **New 2048 game started by @{safe_actor}!** (Game #{game['games_played']})\n\n"
                f"Head back to the [profile README](https://github.com/ArsinShaabani) to see the fresh board!",
                "2048-game",
            )

        if action == "move" and len(parts) >= 3:
            direction = parts[2].lower()
            if direction not in ("up", "down", "left", "right"):
                return (
                    False,
                    f"⚠️ Unknown direction `{direction}`. Use `up`, `down`, `left`, or `right`.",
                    "2048-game",
                )

            if game.get("status") == "game_over":
                return (
                    False,
                    "🎮 The current board is **Game Over**! Click **🔄 New Game** on the profile README to start a fresh round.",
                    "2048-game",
                )

            new_board, gain, changed = move_board(game["board"], direction)
            if not changed:
                return (
                    False,
                    f"↔️ Moving **{direction.upper()}** didn't shift any tiles, @{safe_actor}. Try a different direction!",
                    "2048-game",
                )

            last_spawn = spawn_tile(new_board)
            game["board"] = new_board
            game["score"] = int(game["score"]) + gain
            game["best_score"] = max(int(game["best_score"]), game["score"])
            game["moves"] = int(game["moves"]) + 1
            top = max_tile(new_board)
            game["best_tile"] = max(int(game.get("best_tile", 0)), top)
            game["last_move"] = direction
            game["last_player"] = safe_actor
            game["last_spawn"] = last_spawn
            game["updated_at"] = utc_now_iso()

            lb = game.setdefault("leaderboard", {})
            entry = lb.setdefault(safe_actor, {"moves": 0, "points": 0})
            entry["moves"] = int(entry.get("moves", 0)) + 1
            entry["points"] = int(entry.get("points", 0)) + gain

            if not has_valid_moves(new_board):
                game["status"] = "game_over"
                extra = "\n\n💥 **Game Over!** No moves remaining — click **New Game** to start a new run."
            elif top >= 2048:
                game["status"] = "won"
                extra = "\n\n🏆 **2048 REACHED!** You can keep playing for an even higher score!"
            else:
                game["status"] = "playing"
                extra = ""

            save_state(state)
            render_all(state)
            return (
                True,
                f"🕹️ **Moved {DIR_ARROWS[direction]}** by @{safe_actor}!\n\n"
                f"- **Score:** `{game['score']}` (`+{gain}` pts)\n"
                f"- **Best Score:** `{game['best_score']}` · **Highest Tile:** `{top}` · **Moves:** `{game['moves']}`"
                f"{extra}\n\n"
                f"Check the updated board on [my profile](https://github.com/ArsinShaabani)!",
                "2048-game",
            )

        return (
            False,
            "Usage: `2048|move|up`, `2048|move|down`, `2048|move|left`, `2048|move|right`, or `2048|new`.",
            "2048-game",
        )

    if cmd == "poll":
        action = parts[1].lower() if len(parts) > 1 else ""
        choice = parts[2] if len(parts) > 2 else ""
        valid_ids = {o["id"]: o for o in POLL_OPTIONS}
        if action == "vote" and choice in valid_ids:
            poll = state["poll"]
            prev = poll["votes"].get(safe_actor)
            poll["votes"][safe_actor] = choice
            poll["updated_at"] = utc_now_iso()
            save_state(state)
            render_all(state)
            chosen = valid_ids[choice]["title"]
            verb = "updated your vote to" if prev and prev != choice else "voted for"
            return (
                True,
                f"🗳️ Thanks @{safe_actor}! You {verb} **Option #{choice}: {chosen}**.\n\n"
                f"The live poll chart on [my profile](https://github.com/ArsinShaabani) has been updated!",
                "community-poll",
            )
        return (
            False,
            "Usage: `poll|vote|1`, `poll|vote|2`, `poll|vote|3`, or `poll|vote|4`.",
            "community-poll",
        )

    if cmd == "guestbook":
        raw_msg = "|".join(parts[1:]).strip() if len(parts) > 1 else ""
        if raw_msg.lower() in ("", "sign", "your message here"):
            # Fallback to first non-comment line of body
            body_lines = [
                ln.strip()
                for ln in (body or "").splitlines()
                if ln.strip() and not ln.strip().startswith("<!--") and not ln.strip().startswith(">")
            ]
            raw_msg = body_lines[0] if body_lines else ""

        msg = sanitize_guestbook_message(raw_msg)
        if not msg:
            return (
                False,
                "✍️ Please include a short note in the title (`guestbook|Hello from ...`) or in the issue body!",
                "guestbook",
            )

        gb = state["guestbook"]
        entries: list[dict[str, str]] = gb.setdefault("entries", [])
        entries.insert(0, {"user": safe_actor, "message": msg, "date": utc_today()})
        gb["entries"] = entries[:12]
        save_state(state)
        render_all(state)
        return (
            True,
            f"📟 Signal logged! Thanks for signing my terminal guestbook, @{safe_actor}:\n\n> `{msg}`\n\n"
            f"See your entry live on [my profile](https://github.com/ArsinShaabani)!",
            "guestbook",
        )

    return (False, "", "")


def main() -> int:
    parser = argparse.ArgumentParser(description="ArsinShaabani GitHub Profile Arcade Engine")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("render", help="Render all arcade SVGs from data/arcade_state.json")
    sub.add_parser("init", help="Initialize fresh arcade state and render SVGs")

    issue_p = sub.add_parser("handle-issue", help="Process an incoming GitHub Issue command")
    issue_p.add_argument("--title", required=True)
    issue_p.add_argument("--body", default="")
    issue_p.add_argument("--actor", required=True)
    issue_p.add_argument("--result-json", default="")

    args = parser.parse_args()

    if args.command == "init":
        state = create_initial_state()
        save_state(state)
        render_all(state)
        print("Initialized data/arcade_state.json and rendered arcade SVGs.")
        return 0

    if args.command == "render":
        state = load_state()
        render_all(state)
        print("Rendered arcade SVGs from data/arcade_state.json.")
        return 0

    if args.command == "handle-issue":
        changed, reply, label = handle_issue(args.title, args.body, args.actor)
        result = {"changed": changed, "reply": reply, "label": label}
        if args.result_json:
            Path(args.result_json).write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
        print(json.dumps(result, ensure_ascii=False))
        return 0

    return 1


if __name__ == "__main__":
    sys.exit(main())
