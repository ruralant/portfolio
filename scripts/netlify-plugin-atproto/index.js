import { publish } from "./publish.js";

/**
 * Runs once the deploy is live, because readers check a record against the page it points to.
 * A failure here is reported in the deploy log and leaves the deploy up; the next one retries.
 *
 * @param {{
 *   constants: { PUBLISH_DIR: string },
 *   utils: { build: { failPlugin: (message: string, options?: { error: unknown }) => void } }
 * }} context
 */
export const onSuccess = async ({ constants, utils }) => {
  if (process.env.CONTEXT !== "production") return;
  try {
    console.log(await publish(constants.PUBLISH_DIR, process.env.ATPROTO_APP_PASSWORD));
  } catch (error) {
    utils.build.failPlugin("The posts weren't published to AT Protocol", { error });
  }
};
