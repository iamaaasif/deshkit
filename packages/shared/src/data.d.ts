// The data files are large, so TypeScript must not work out a type for each row. The readers check what they need.
declare module '*.json' {
  const value: unknown;
  export default value;
}
