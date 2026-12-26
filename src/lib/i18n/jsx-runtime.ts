// Wraps React's JSX runtime (see jsxImportSource in tsconfig.json) so that
// interface text is translated at render time, without a call at each string.
import * as React from "react/jsx-runtime";
import { translateProps } from "./translate-props";

export type { JSX } from "react/jsx-runtime";
export const Fragment = React.Fragment;

export const jsx: typeof React.jsx = (type, props, key) =>
  React.jsx(type, translateProps(type, props as Record<string, unknown>), key);

export const jsxs: typeof React.jsxs = (type, props, key) =>
  React.jsxs(type, translateProps(type, props as Record<string, unknown>), key);
