# Bank logos

Drop official logos here as `<bank code>.svg` or `<bank code>.png` (e.g. `hbl.svg`, `meezan.png`).
Bank codes are listed in `src/lib/banks.ts`. Then list the codes you added in
`NEXT_PUBLIC_LOCAL_BANK_LOGOS` (e.g. `hbl,meezan`, or `*` for all) so the app tries the local file
first. Without that, it uses free favicon services and finally a brand-coloured monogram.
