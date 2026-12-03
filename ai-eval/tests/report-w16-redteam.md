# Round 16 Red-team findings (summary)

Independent of phrasing heuristics; addressed in Round 17.

- **A**: Dummy contacts must not score email+phone match in repeat recognition.
- **B**: Partial real contact overlap still shows content-free peer 要確認 line.
- **C**: Narrow placeholder detection (email local+domain; plausible JP phones).
- **D**: Reject 1-char iteration/jamo marks as person names.
- **E**: 未入力 vs アレルギーなし（確認済み）; mixed legacy allergy sentences → 移し替え待ち.
- **F**: No food 反映 prep for allergy wording; 苦手 verbatim; prep dedupe for 要確認.