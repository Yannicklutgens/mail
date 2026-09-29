export interface ExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export interface ExecOptions {
  /** Container to run in; defaults to env.mailContainer */
  container?: string;
  /** Written to the command's stdin, then closed */
  stdin?: string;
}
