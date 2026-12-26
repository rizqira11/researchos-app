import * as React from "react/jsx-dev-runtime";
import { translateProps } from "./translate-props";

export type { JSX } from "react/jsx-dev-runtime";
export const Fragment = React.Fragment;

export const jsxDEV: typeof React.jsxDEV = (type, props, ...rest) =>
  React.jsxDEV(type, translateProps(type, props as Record<string, unknown>), ...rest);
