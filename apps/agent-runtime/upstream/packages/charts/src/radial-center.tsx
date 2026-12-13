import "./radial-charts.css";

export function RadialCenter(props: {
  x: number;
  y: number;
  width: number;
  value: string;
  label: string;
  gauge?: boolean;
}) {
  return (
    <div
      class={["gestiaph-chart-radial-center", { "gestiaph-chart-gauge-center": props.gauge === true }]}
      style={{
        width: `${props.width}px`,
        transform: `translate(${props.x - props.width / 2}px, calc(${props.y}px - 50%))`,
      }}
    >
      <span class="gestiaph-chart-radial-center-value">{props.value}</span>
      <span class="gestiaph-chart-radial-center-label">{props.label}</span>
    </div>
  );
}
