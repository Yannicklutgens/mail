import Docker from "dockerode"
import {env} from "../config/env";
import {PassThrough} from "node:stream";
import {text} from "node:stream/consumers";
import {ExecOptions, ExecResult} from "../models/exec.model";

let docker: Docker | null = null;

export function getDocker(): Docker {
  if(!docker) {
    docker = new Docker({ socketPath: env.socketPath })
  }
  return docker
}

/** Runs a command in a container and returns its output. Does not throw on a non-zero exit. */
export async function execInContainer(cmd: string[], options: ExecOptions = {}): Promise<ExecResult> {
  const docker = getDocker()
  const container = docker.getContainer(options.container ?? env.mailContainer)

  const exec = await container.exec({
    Cmd: cmd,
    AttachStdin: options.stdin !== undefined,
    AttachStdout: true,
    AttachStderr: true
  })

  const stream = await exec.start({
    hijack: options.stdin !== undefined,
    stdin: options.stdin !== undefined
  })

  // Docker multiplexes stdout and stderr into a single framed stream
  const stdout = new PassThrough()
  const stderr = new PassThrough()
  docker.modem.demuxStream(stream, stdout, stderr)
  stream.on("end", () => {
    stdout.end()
    stderr.end()
  })

  if(options.stdin !== undefined) {
    stream.end(options.stdin)
  }

  const [out, err] = await Promise.all([text(stdout), text(stderr)])

  const {ExitCode} = await exec.inspect()
  const exitCode = ExitCode ?? 0

  // Only log the command, never stdin: it can contain passwords
  if(exitCode !== 0) {
    console.error(`[exec] ${cmd.join(" ")} exited with ${exitCode}`, { stderr: err.trim(), stdout: out.trim() })
  }

  return { stdout: out, stderr: err, exitCode }
}

/** Same, but throws when the command fails, and returns stdout split into non-empty trimmed lines. */
export async function execLines(cmd: string[], options: ExecOptions = {}): Promise<string[]> {
  const {stdout, stderr, exitCode} = await execInContainer(cmd, options)
  if(exitCode !== 0) {
    throw new Error(stderr.trim() || `${cmd.join(" ")} exited with code ${exitCode}`)
  }
  return stdout.split("\n").map((line) => line.trim()).filter(Boolean)
}

export async function restartContainer(containerName: string): Promise<boolean> {
  try {
    const docker = getDocker()
    const container = docker.getContainer(containerName)
    await container.restart()
    return true
  } catch (e) {
    console.error(`Failed to restart ${containerName}:`, e)
    return false
  }

}