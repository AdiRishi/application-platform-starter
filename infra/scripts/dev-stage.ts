/**
 * Prints the dev stage of the checkout it runs in, for `pnpm dev` and
 * `pnpm dev:destroy`.
 */
import { checkoutStage } from "../src/dev-stages.ts";

process.stdout.write(`${checkoutStage(process.cwd())}\n`);
