import Docker from "dockerode"
import {env} from "../config/env";

let docker: Docker | null = null;

export function getDocker(): Docker {
  if(!docker) {
    docker = new Docker({ socketPath: env.socketPath })
  }
  return docker
}