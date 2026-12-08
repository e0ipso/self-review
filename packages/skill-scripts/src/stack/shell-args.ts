/** Render arguments for a POSIX shell and for the guide skill's diff argument tokenizer. */
export function formatShellArgs(args: readonly string[]): string {
  return args
    .map(arg => (/^[A-Za-z0-9_./:=,@+%-]+$/.test(arg) ? arg : `'${arg.replace(/'/g, "'\\''")}'`))
    .join(' ');
}
