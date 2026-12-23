import { useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import { PageHeading } from '../components/ui/Status';
import { motionSetting, setMotionSetting } from '../components/globe/motion';

export default function SettingsPage() {
  const [status, setStatus] = useState<'idle'|'checking'|'ok'|'failed'>('idle');
  const [reduced, setReduced] = useState(() => motionSetting() === 'reduced');
  const check = async () => { setStatus('checking'); try { await api.list(0, 1); setStatus('ok'); } catch { setStatus('failed'); } };
  const toggleMotion = (value: boolean) => { setReduced(value); setMotionSetting(value ? 'reduced' : 'system'); };
  return <><PageHeading eyebrow="Settings" title="Settings" description="Check the connection and adjust motion on this device." /><section className="panel settings-panel"><div className="settings-row"><div><h2>Assessment service</h2><p>Checks that this website can reach the service that runs the analysis.</p><code>{api.baseUrl}</code></div><button className="button button-quiet" onClick={() => void check()} disabled={status === 'checking'}><RefreshCw size={15} className={status === 'checking' ? 'spin' : ''} /> Check connection</button></div>{status !== 'idle' && <p className={`connection-status connection-${status}`}>{status === 'ok' ? <><CheckCircle2 size={15} /> Connected. The assessment service is responding.</> : status === 'failed' ? 'The assessment service did not respond. Try again in a moment.' : 'Checking…'}</p>}<div className="settings-row"><div><h2>Reduced motion</h2><p>Stops the globe turning and the route pulses on this device. Your system’s reduced-motion setting is always respected.</p></div><label className="switch"><input type="checkbox" checked={reduced} onChange={(event) => toggleMotion(event.target.checked)} /><span /><b>{reduced ? 'On' : 'Off'}</b></label></div></section></>;
}
