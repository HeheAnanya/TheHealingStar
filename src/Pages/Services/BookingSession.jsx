import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "./BookingSession.css";

const CALENDLY_SCRIPT = "https://assets.calendly.com/assets/external/widget.js";

const BookingSession = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [error, setError] = useState("");
  const booking = location.state || {};

  useEffect(() => {
    if (!booking.schedulingUrl) {
      setError("Your booking session details are missing. Please return to services and start again.");
      return undefined;
    }

    let cancelled = false;
    const handleCalendlyMessage = (event) => {
      if (event.origin !== "https://calendly.com") return;
      if (event.data?.event === "calendly.event_scheduled") {
        navigate(`/booking-success?serviceOrderId=${encodeURIComponent(booking.serviceOrderId || "")}`, {
          replace: true,
          state: { serviceName: booking.serviceName || "your session" },
        });
      }
    };

    window.addEventListener("message", handleCalendlyMessage);

    const initialise = () => {
      if (cancelled || !containerRef.current || !window.Calendly) return;
      containerRef.current.innerHTML = "";
      window.Calendly.initInlineWidget({
        url: booking.schedulingUrl,
        parentElement: containerRef.current,
        prefill: {
          name: booking.name || "",
          email: booking.email || "",
        },
      });
    };

    const existingScript = document.querySelector(`script[src="${CALENDLY_SCRIPT}"]`);
    if (window.Calendly) {
      initialise();
    } else if (existingScript) {
      existingScript.addEventListener("load", initialise, { once: true });
      existingScript.addEventListener("error", () => {
        if (!cancelled) setError("Calendly could not be loaded. Please refresh and try again.");
      }, { once: true });
    } else {
      const script = document.createElement("script");
      script.src = CALENDLY_SCRIPT;
      script.async = true;
      script.onload = initialise;
      script.onerror = () => {
        if (!cancelled) setError("Calendly could not be loaded. Please check your connection and try again.");
      };
      document.body.appendChild(script);
    }

    return () => {
      cancelled = true;
      window.removeEventListener("message", handleCalendlyMessage);
      if (containerRef.current) containerRef.current.innerHTML = "";
    };
  }, [booking.schedulingUrl, booking.name, booking.email, booking.serviceOrderId, booking.serviceName, navigate]);

  return (
    <main className="booking-session-page">
      <section className="booking-session-card">
        <p className="booking-session-eyebrow">THE HEALING STAR</p>
        <h1>Choose your session time</h1>
        <p className="booking-session-intro">
          Your payment has been verified. Select a convenient time below to complete your booking.
        </p>
        {error ? (
          <div className="booking-session-error" role="alert">
            <p>{error}</p>
            <Link to="/services">Back to services</Link>
          </div>
        ) : (
          <div ref={containerRef} className="booking-session-calendly" aria-label="Calendly booking calendar" />
        )}
        <p className="booking-session-note">
          After you confirm your slot, you'll be returned to The Healing Star.
        </p>
      </section>
    </main>
  );
};

export default BookingSession;
