import React from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import "./BookingSuccess.css";

const BookingSuccess = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const serviceOrderId = searchParams.get("serviceOrderId");
  const serviceName = location.state?.serviceName || "your healing session";

  return (
    <main className="booking-success-page">
      <section className="booking-success-card">
        <div className="booking-success-mark" aria-hidden="true">✓</div>
        <p className="booking-success-eyebrow">THE HEALING STAR</p>
        <h1>Thank you for booking!</h1>
        <p>
          Your time selection for {serviceName} has been submitted. We're confirming the appointment details.
        </p>
        {serviceOrderId && <p className="booking-success-reference">Booking reference: #{serviceOrderId}</p>}
        <p className="booking-success-note">
          Your appointment confirmation and session details will be sent to your registered email once the booking is received.
        </p>
        <Link className="booking-success-home" to="/">Back to home</Link>
      </section>
    </main>
  );
};

export default BookingSuccess;
