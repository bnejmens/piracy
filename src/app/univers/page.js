import Guide, { guideMeta } from '../wiki/Guide'
export const metadata = guideMeta('univers')
export const dynamic = 'force-dynamic'
export default function Page() { return <Guide name="univers" /> }
