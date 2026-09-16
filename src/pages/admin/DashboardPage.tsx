import {Button, PageHeader} from "@jannes64/ui";

export default function DashboardPage() {
  return (<div>
    <PageHeader
      title="Agents"
      actions={
        <Button variant="primary">
          Generate enrollment token
        </Button>
      }
    />
  </div>)
}