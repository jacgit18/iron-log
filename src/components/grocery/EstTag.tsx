import './EstTag.css';

/** The mark after a price that is an estimate (ADR 216): "est." on screen, "estimated" to a screen reader. */
export default function EstTag() {
  return (<><span className="gest" aria-hidden="true">est.</span><span className="vh"> estimated</span></>);
}
