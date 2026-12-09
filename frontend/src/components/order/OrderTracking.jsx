import { Badge } from "@/components/ui/Badge";

const TRACKING_STEPS = [
  "Order Placed",
  "Order Confirmed",
  "Processing",
  "Packed",
  "Shipped",
  "Out for Delivery",
  "Delivered",
];

function formatTrackingTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function trackingHref(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

export function OrderTracking({ order, compact = false }) {
  const timeline = order.timeline ?? [];
  const activeIndex = TRACKING_STEPS.indexOf(order.status);
  const latestEvent = timeline[timeline.length - 1];
  const trackingUrl = trackingHref(order.trackingUrl);

  if (compact) {
    return (
      <div className="mt-4 rounded-lg border border-line bg-section/50 px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-label-sm font-semibold text-ink">Delivery tracking</p>
          <Badge variant={order.status === "Delivered" ? "success" : "outline"}>
            {order.status}
          </Badge>
        </div>
        <p className="mt-1 text-body-sm text-muted">
          {latestEvent?.location ? `${latestEvent.location} · ` : ""}
          {formatTrackingTime(latestEvent?.at) ?? "Waiting for the latest update"}
        </p>
        {order.trackingNumber ? (
          <p className="mt-1 text-body-sm text-muted">
            {order.courierName || "Courier"} · {order.trackingNumber}
            {trackingUrl ? (
              <>
                {" · "}
                <a
                  href={trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-accent underline underline-offset-2"
                >
                  Track parcel
                </a>
              </>
            ) : null}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      {activeIndex < 0 ? (
        <div className="mb-5 rounded-lg border border-line bg-section/60 p-4">
          <p className="text-label-md font-semibold text-ink">{order.status}</p>
          <p className="mt-1 text-body-sm text-muted">
            {formatTrackingTime(latestEvent?.at) ?? "Status update pending"}
          </p>
        </div>
      ) : (
        <ol className="relative mt-5 space-y-0">
          {TRACKING_STEPS.map((step, index) => {
            const event = [...timeline].reverse().find((entry) => entry.status === step);
            const completed = index < activeIndex || order.status === "Delivered";
            const current = index === activeIndex && order.status !== "Delivered";
            const state = completed ? "Completed" : current ? "In progress" : "Pending";
            return (
              <li key={step} className="relative flex min-h-20 gap-4 pb-5 last:min-h-0 last:pb-0">
                {index < TRACKING_STEPS.length - 1 ? (
                  <span
                    className={`absolute top-10 bottom-0 left-4 w-px ${
                      completed ? "bg-accent" : "bg-line"
                    }`}
                    aria-hidden="true"
                  />
                ) : null}
                <span
                  className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border text-body-sm ${
                    completed
                      ? "border-accent bg-accent text-on-accent"
                      : current
                        ? "border-accent bg-surface text-accent"
                        : "border-line-strong bg-surface text-subtle"
                  }`}
                  aria-hidden="true"
                >
                  {completed ? "✓" : index + 1}
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className={`text-label-md ${completed || current ? "text-ink" : "text-muted"}`}
                    >
                      {step}
                    </p>
                    <Badge variant={completed ? "success" : current ? "default" : "outline"}>
                      {state}
                    </Badge>
                  </div>
                  <p className="mt-1 text-body-sm text-muted">
                    {event ? formatTrackingTime(event.at) : "Update pending"}
                  </p>
                  {event?.location ? (
                    <p className="mt-1 text-body-sm text-ink">{event.location}</p>
                  ) : null}
                  {event?.note ? (
                    <p className="mt-1 text-body-sm text-muted">{event.note}</p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {order.status !== "Delivered" && order.deliveredAt ? (
        <p className="mt-4 text-body-sm text-muted">
          Delivered {formatTrackingTime(order.deliveredAt)}
        </p>
      ) : null}

      {order.trackingNumber ? (
        <div className="mt-5 border-t border-line pt-4 text-body">
          <p className="font-medium text-ink">{order.courierName || "Courier"}</p>
          <p className="mt-1 text-muted">Tracking number: {order.trackingNumber}</p>
          {trackingUrl ? (
            <a
              href={trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex font-medium text-accent underline underline-offset-2"
            >
              Open courier tracking
            </a>
          ) : null}
        </div>
      ) : null}

      {timeline.length ? (
        <div className="mt-5 border-t border-line pt-4">
          <h3 className="text-label-sm font-semibold text-muted">Recent updates</h3>
          <ol className="mt-3 space-y-3">
            {[...timeline].reverse().map((event, index) => {
              const time = formatTrackingTime(event.at);
              return (
                <li key={`${event._id ?? event.status}-${index}`} className="text-body-sm">
                  <p className="font-medium text-ink">{event.status}</p>
                  {time ? (
                    <time dateTime={new Date(event.at).toISOString()} className="text-muted">
                      {time}
                    </time>
                  ) : null}
                  {event.location ? <p className="text-muted">{event.location}</p> : null}
                  {event.note ? <p className="text-muted">{event.note}</p> : null}
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
    </div>
  );
}
