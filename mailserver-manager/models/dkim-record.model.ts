export interface DkimRecord {
  name: string   // DNS record name, e.g. mail._domainkey.example.com
  value: string  // TXT value, e.g. v=DKIM1; k=rsa; p=MIIB...
}