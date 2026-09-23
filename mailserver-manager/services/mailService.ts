import {getDocker} from "../docker";
import {env} from "../config/env";
import {PassThrough} from "node:stream";
import {text} from "node:stream/consumers";

export async function getUsers(): Promise<string[]> {
  const container = getDocker().getContainer(env.mailContainer)

  const exec = await container.exec({
    Cmd: ['doveadm', 'user', '*'],
    AttachStdout: true,
    AttachStderr: true
  })

  const stream = await exec.start({})

  // Docker multiplexes stdout and stderr into a single framed stream
  const stdout = new PassThrough()
  const stderr = new PassThrough()
  getDocker().modem.demuxStream(stream, stdout, stderr)
  stream.on("end", () => {
    stdout.end()
    stderr.end()
  })

  const [out, err] = await Promise.all([text(stdout), text(stderr)])

  const {ExitCode} = await exec.inspect()
  if (ExitCode !== 0) {
    throw new Error(err.trim() || `doveadm exited with code ${ExitCode}`)
  }

  return out.split("\n").map((line) => line.trim()).filter(Boolean)
}
