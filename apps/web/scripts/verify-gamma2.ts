import { prepareIsolatedVerifyDb } from "./verify-isolated-db";

prepareIsolatedVerifyDb("gamma2");

import { closeDb } from "../src/db/client";
import { createGuest } from "../src/lib/repositories/guests";
import { findSimilarNameWarnings } from "../src/lib/resolution/name-warnings";
import { normalizePersonName } from "../src/lib/resolution/name-normalize";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

function main() {
  assert(
    normalizePersonName("やまだ　タロウ") === normalizePersonName("ヤマダタロウ"),
    "kana normalize",
  );
  createGuest({
    displayName: "ヤマダ タロウ",
    contactEmail: "yamada2@example.com",
  });
  createGuest({
    displayName: "山田 太郎",
    contactEmail: "yamada@example.com",
  });
  createGuest({
    displayName: "鈴木 花子",
    contactPhone: "09011112222",
  });

  const kanaWarn = findSimilarNameWarnings(
    "山田太郎",
    null,
    null,
    [],
    "やまだ　たろう",
  );
  assert(kanaWarn.length >= 1, "kana warn");

  const contactWarn = findSimilarNameWarnings(
    "別人 太郎",
    "yamada@example.com",
    null,
    [],
    null,
  );
  assert(
    contactWarn.some((w) => w.reason === "contact_match_different_name"),
    "email match warn",
  );

  console.log("verify-gamma2: ok");
}

main();
closeDb();