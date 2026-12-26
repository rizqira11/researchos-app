import { getLang, t } from "./index";

const ATTRS = ["placeholder", "aria-label", "title", "alt"];
const SKIP = new Set(["script", "style", "code", "pre"]);

type Props = Record<string, unknown>;

/** Translates the text children and text attributes of one JSX element. */
export function translateProps(type: unknown, props: Props): Props {
  if (getLang() === "en" || !props || SKIP.has(type as string)) return props;
  const tag = typeof type === "string" ? type : "href" in props ? "a" : undefined;
  let next: Props | null = null;
  const set = (key: string, value: unknown) => {
    next ??= { ...props };
    next[key] = value;
  };

  const { children } = props;
  if (type === "textarea") {
    // What the owner typed stays untouched; only the attributes change.
  } else if (typeof children === "string") {
    const out = t(children, tag);
    if (out !== children) set("children", out);
  } else if (Array.isArray(children) && children.some((c) => typeof c === "string")) {
    set("children", children.map((c) => (typeof c === "string" ? t(c, tag) : c)));
  }
  // An option without a value submits its text, so keep the original text as value.
  if (type === "option" && next && props.value === undefined) {
    set("value", Array.isArray(children) ? children.join("") : children);
  }
  for (const key of ATTRS) {
    const value = props[key];
    if (typeof value === "string") {
      const out = t(value, tag);
      if (out !== value) set(key, out);
    }
  }
  return next ?? props;
}
