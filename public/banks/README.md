# Bank logos

Drop official logos here as `<bank code>.svg` or `<bank code>.png` (e.g. `hbl.svg`, `meezan.png`).
Bank codes are listed in `src/lib/banks.ts`. Then list the codes you added in
`NEXT_PUBLIC_LOCAL_BANK_LOGOS` (e.g. `hbl,meezan`, or `*` for all) so the app tries the local file
first. Without that, it uses free favicon services and finally a brand-coloured monogram.

Bundled already (no env var needed): `alfalah.png`, `ubl.png` and the installment stores
`afzal-electronics.png`, `naeem-electronics.png`, `qistbazaar.png`, `kistpay.png`. Ruba Digital's
site serves no icon, so it falls back to the monogram until a logo is dropped here as `ruba-digital.png`.
