#!/usr/bin/env tsx
import { seedShimodaPilot } from "./lib/seed-shimoda-pilot";
import { closeDb } from "../src/db/client";

const seed = seedShimodaPilot();
console.log(JSON.stringify(seed, null, 2));
closeDb();