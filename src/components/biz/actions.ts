import * as leads from "@/app/admin/_actions/leads";
import * as office from "@/app/admin/_actions/office";
import { demoOnly } from "@/app/(biz-demo)/demo/business/actions";

const live = { ...leads, ...office };
const demo = Object.fromEntries(Object.keys(live).map((k) => [k, demoOnly])) as unknown as typeof live;
/** The forms' server actions. In the demo every form goes to one action that saves nothing. */
export const actionsFor = (isDemo: boolean) => (isDemo ? demo : live);
