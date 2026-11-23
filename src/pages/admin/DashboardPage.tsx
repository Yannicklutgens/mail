import {Badge, type BadgeTone, List, ListItem, PageHeader, Panel, StatGrid, StatTile} from "@jannes64/ui";
import {useEffect, useState} from "react";
import {Link} from "react-router-dom";
import type {Dashboard} from "../../models/dashboard.model.ts";
import {getDashboard} from "../../services/dashboardService.ts";
import {formatBytes, formatDuration} from "../../utils/format.ts";
import "./DashboardPage.css";

function mailserverBadge(status: Dashboard["mailserver"]): {tone: BadgeTone, label: string} {
  if(!status.reachable) return {tone: "offline", label: "Manager unreachable"}
  if(status.state !== "running") return {tone: "error", label: status.state ?? "Unknown"}
  if(status.health === "starting") return {tone: "pending", label: "Starting"}
  if(status.health === "unhealthy") return {tone: "error", label: "Unhealthy"}
  return {tone: "online", label: status.health === "healthy" ? "Healthy" : "Running"}
}

function Unavailable() {
  return <p className="muted dashboard-empty">Unavailable</p>
}

export default function DashboardPage() {

  const [dashboard, setDashboard] = useState<Dashboard | null | undefined>(undefined)

  useEffect(() => {
    getDashboard().then(setDashboard)
  }, [])

  if(dashboard === undefined) {
    return (<div>
      <PageHeader title="Dashboard" />
      <p className="muted">Loading...</p>
    </div>)
  }

  if(dashboard === null) {
    return (<div>
      <PageHeader title="Dashboard" />
      <p className="error-text">Failed to load the dashboard</p>
    </div>)
  }

  const {users, invites, domains, mailboxes, linkedMailboxes, mailserver, storage} = dashboard
  const badge = mailserverBadge(mailserver)
  const diskPercent = storage ? Math.round((storage.disk.used / storage.disk.total) * 100) : 0

  return (<div>
    <PageHeader
      title="Dashboard"
      actions={
        <div className="dashboard-status">
          <span className="muted">Mailserver</span>
          <Badge tone={badge.tone} dot>{badge.label}</Badge>
          {mailserver.reachable && mailserver.state === "running" && mailserver.startedAt && (
            <span className="muted">up {formatDuration(new Date(mailserver.startedAt))}</span>
          )}
        </div>
      }
    />

    <StatGrid>
      <StatTile
        value={users?.total ?? "–"}
        label={users ? `Users · ${users.admins} admin${users.admins === 1 ? "" : "s"}` : "Users"}
      />
      <StatTile
        value={mailboxes?.total ?? "–"}
        label={linkedMailboxes ? `Mailboxes · ${linkedMailboxes.external} external linked` : "Mailboxes"}
      />
      <StatTile value={domains?.length ?? "–"} label="Domains" />
      <StatTile value={invites?.length ?? "–"} label="Pending invites" />
      <StatTile
        value={storage ? formatBytes(storage.used) : "–"}
        label={storage ? `Mail storage · ${100 - diskPercent}% disk free` : "Mail storage"}
      />
    </StatGrid>

    <div className="dashboard-grid">
      <Panel headerStart={<strong>Recent users</strong>} headerEnd={<Link to="/users">View all</Link>}>
        {users === null ? <Unavailable /> : users.recent.length === 0 ? (
          <p className="muted dashboard-empty">No users yet</p>
        ) : (
          <List density="compact">
            {users.recent.map((u) => (
              <ListItem
                key={u.id}
                title={u.username}
                meta={new Date(u.created_at).toLocaleDateString()}
                trailing={<Badge tone={u.role === "admin" ? "running" : "neutral"}>{u.role}</Badge>}
              />
            ))}
          </List>
        )}
      </Panel>

      <Panel headerStart={<strong>Pending invites</strong>} headerEnd={<Link to="/users">Invite user</Link>}>
        {invites === null ? <Unavailable /> : invites.length === 0 ? (
          <p className="muted dashboard-empty">No pending invites</p>
        ) : (
          <List density="compact">
            {invites.map((i) => (
              <ListItem
                key={i.email + i.created_at}
                title={i.email}
                meta={`expires in ${formatDuration(new Date(), new Date(i.expires_at))}`}
                trailing={<Badge tone="pending">{i.role}</Badge>}
              />
            ))}
          </List>
        )}
      </Panel>

      <Panel headerStart={<strong>Domains</strong>} headerEnd={<Link to="/domains">Manage</Link>}>
        {domains === null ? <Unavailable /> : domains.length === 0 ? (
          <p className="muted dashboard-empty">No domains onboarded</p>
        ) : (
          <List density="compact">
            {domains.map((d) => (
              <ListItem
                key={d.domain}
                title={d.domain}
                trailing={<span className="muted">{d.mailboxes} mailbox{d.mailboxes === 1 ? "" : "es"}</span>}
              />
            ))}
          </List>
        )}
      </Panel>

      <Panel headerStart={<strong>Storage</strong>} headerEnd={<Link to="/mailboxes">Mailboxes</Link>}>
        {storage === null ? <Unavailable /> : (
          <div className="dashboard-storage">
            <div className="dashboard-disk">
              <div className="dashboard-disk-label">
                <span>Disk</span>
                <span className="muted">
                  {formatBytes(storage.disk.used)} of {formatBytes(storage.disk.total)} used
                </span>
              </div>
              <div className="dashboard-disk-bar" role="progressbar" aria-valuenow={diskPercent} aria-valuemin={0} aria-valuemax={100}>
                <div
                  className={"dashboard-disk-fill" + (diskPercent >= 90 ? " danger" : diskPercent >= 75 ? " warning" : "")}
                  style={{width: `${diskPercent}%`}}
                />
              </div>
            </div>
            {storage.top.length === 0 ? (
              <p className="muted">No mailbox data yet</p>
            ) : (
              <List density="compact" title="Largest mailboxes">
                {storage.top.map((m) => (
                  <ListItem key={m.email} title={m.email} trailing={<span className="muted">{formatBytes(m.bytes)}</span>} />
                ))}
              </List>
            )}
          </div>
        )}
      </Panel>
    </div>
  </div>)
}
