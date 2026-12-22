"""
Chuyển ngân hàng câu hỏi dạng bảng QN của FPT (file .docx) sang JSON cho trang ôn luyện.

Mỗi câu là một bảng:
  | QN=302001 | Nội dung câu hỏi |
  | a.        | ...              |   (a. đến f.)
  | ANSWER:   | d                |
  | UNIT:     | 2.5              |   -> chương
  | LEVEL:    | Biết             |   -> mức độ (Biết / Hiểu / Vận dụng)  (dòng nên thêm)
  | MIX CHOICES: | yes           |

Câu thiếu dòng LEVEL bị bỏ qua và được liệt kê để giảng viên bổ sung.

Cách dùng:
  pip install python-docx
  python tools/docx_to_json.py --course MAS291 --title "Statistics & Probability" \
      --out data/MAS291.json  file1.docx file2.docx ...
Có thể đặt tên chương:  --chapter "2.5=Quy tắc nhân & Xác suất toàn phần"
"""
import argparse, json, re, unicodedata
from docx import Document

def norm_level(v):
    v = unicodedata.normalize("NFD", (v or "").strip().lower())
    v = "".join(c for c in v if unicodedata.category(c) != "Mn").replace("đ", "d").replace(" ", "")
    if v in ("biet", "1", "nb", "nhanbiet", "remember"): return "biet"
    if v in ("hieu", "2", "th", "thonghieu", "understand"): return "hieu"
    if v in ("vandung", "3", "4", "vd", "vandungcao", "apply"): return "vandung"
    return None

def parse(path, default_level):
    out = []
    for t in Document(path).tables:
        rows = [[c.text.strip() for c in r.cells] for r in t.rows]
        if not rows or not rows[0][0].upper().startswith("QN"):
            continue
        q = {"id": rows[0][0].split("=", 1)[-1].strip(), "question": rows[0][1] if len(rows[0]) > 1 else "",
             "options": [], "answer": "", "chapter": "", "level": None, "mix": True}
        for r in rows[1:]:
            k, v = r[0].strip().lower(), (r[1] if len(r) > 1 else "").strip()
            if re.fullmatch(r"[a-f]\.", k):
                if v: q["options"].append(v)
            elif k.startswith("answer"): q["answer"] = v.lower()[:1]
            elif k.startswith("unit"): q["chapter"] = v
            elif k.startswith("level") or k.startswith("muc"): q["level"] = norm_level(v)
            elif k.startswith("mix"): q["mix"] = v.lower() not in ("no", "n", "0")
        if not q["level"]:
            print(f"  ! Bỏ qua câu {q['id']} (thiếu dòng LEVEL: Biết/Hiểu/Vận dụng)"); continue
        if len(q["options"]) >= 2 and q["answer"]:
            out.append(q)
        else:
            print(f"  ! Bỏ qua câu {q['id']} (thiếu đáp án)")
    return out

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--course", required=True)
    ap.add_argument("--title", default="")
    ap.add_argument("--out", required=True)
    ap.add_argument("--chapter", action="append", default=[], help='"2.5=Tên chương"')
    a = ap.parse_args()
    qs = []
    for f in a.files:
        got = parse(f, None); print(f"{f}: {len(got)} câu"); qs += got
    names = dict(c.split("=", 1) for c in a.chapter)
    ids = sorted({q["chapter"] for q in qs}, key=lambda s: [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", s)])
    bank = {"course": a.course, "title": a.title,
            "chapters": [{"id": i, "title": names.get(i, ""), "vi": names.get(i, "")} for i in ids], "questions": qs}
    with open(a.out, "w", encoding="utf-8") as fh:
        json.dump(bank, fh, ensure_ascii=False, indent=1)
    print(f"Đã ghi {len(qs)} câu vào {a.out}")
