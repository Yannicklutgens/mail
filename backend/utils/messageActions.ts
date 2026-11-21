import {Rule, validateRequest} from "./validation";

// every action with the actionOptions it takes; {} means none
const ACTIONS = {
  delete: {},
  read: {},
  unread: {},
  star: {},
  unstar: {},
  trash: {},
  move: {to: "string"},
} satisfies Record<string, Record<string, Rule>>;

export type ActionName = keyof typeof ACTIONS;

export type MessageAction =
  | {action: "delete" | "read" | "unread" | "trash" | "star" | "unstar"; actionOptions: {}}
  | {action: "move"; actionOptions: {to: string}};

// checks action against allowed, then its actionOptions against the rules of that action
export function validateAction(input: Record<string, any> | undefined, allowed: ActionName[] = Object.keys(ACTIONS) as ActionName[]):
  {data: MessageAction; error?: undefined} | {data?: undefined; error: string} {
  const action = input?.action;
  if (!allowed.includes(action)) return {error: "action"};

  const options = input?.actionOptions ?? {};
  if (typeof options !== "object" || Array.isArray(options)) return {error: "actionOptions"};

  const {data, error} = validateRequest(ACTIONS[action as ActionName], options);
  if (error !== undefined) return {error: `actionOptions.${error}`};

  return {data: {action, actionOptions: data} as MessageAction};
}
