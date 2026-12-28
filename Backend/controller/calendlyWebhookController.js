const crypto = require("crypto");
const prisma = require("../prisma/client");
const { sendServiceBookingEmails } = require("../services/serviceBookingEmailService");

function verifyCalendlySignature(req) {
  const secret = process.env.CALENDLY_WEBHOOK_SIGNING_KEY;
  const header = req.headers["calendly-webhook-signature"];

  if (!secret || !header || typeof req.rawBody !== "string") {
    console.error("Calendly webhook signature prerequisites missing", {
      hasSigningKey: Boolean(secret),
      hasSignatureHeader: Boolean(header),
      hasRawBody: typeof req.rawBody === "string",
    });
    return false;
  }

  const parts = Object.fromEntries(
    String(header).split(",").map((part) => {
      const index = part.indexOf("=");
      return index < 0
        ? ["", ""]
        : [part.slice(0, index).trim(), part.slice(index + 1).trim()];
    })
  );

  const timestamp = parts.t;
  const signature = parts.v1;
  const timestampNumber = Number(timestamp);

  if (!timestamp || !signature || !Number.isFinite(timestampNumber)) {
    console.error("Calendly webhook signature header is malformed");
    return false;
  }

  if (Math.abs(Date.now() / 1000 - timestampNumber) > 300) {
    console.error("Calendly webhook signature timestamp is outside the allowed window");
    return false;
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${req.rawBody}`, "utf8")
    .digest("hex");

  // Compare decoded hex bytes, not UTF-8 text representations of hex strings.
  let actualBytes;
  let expectedBytes;
  try {
    actualBytes = Buffer.from(signature, "hex");
    expectedBytes = Buffer.from(expected, "hex");
  } catch {
    console.error("Calendly webhook signature could not be decoded");
    return false;
  }

  const valid =
    actualBytes.length === expectedBytes.length &&
    actualBytes.length > 0 &&
    crypto.timingSafeEqual(actualBytes, expectedBytes);

  if (!valid) console.error("Calendly webhook signature mismatch");
  return valid;
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function getCalendlyUris(payload) {
  const scheduledEvent = payload.scheduled_event || {};
  return {
    inviteeUri: payload.uri || payload.invitee?.uri || null,
    eventUri:\n      scheduledEvent.uri ||\n      (typeof payload.event === "string" ? payload.event : payload.event?.uri) ||\n      null,
    eventTypeUri:
      scheduledEvent.event_type ||
      scheduledEvent.event_type_uri ||
      payload.event_type ||
      null,
    scheduledEvent,
  };
}

async function findEligiblePaidOrder({ email, eventTypeUri }) {
  const where = {
    payStatus: "SUCCESS",
    user: { email: { equals: email } },
    appointment: { is: null },
  };

  if (eventTypeUri) {
    where.package = { calendlyEventTypeUri: eventTypeUri };
  }

  return prisma.serviceOrder.findFirst({
    where,
    include: { package: true, user: true, appointment: true },
    orderBy: { createdAt: "asc" },
  });
}

async function calendlyWebhook(req, res) {
  console.info("Calendly webhook received", {
    event: req.body?.event || "unknown",
    hasPayload: Boolean(req.body?.payload),
    hasSignatureHeader: Boolean(req.headers["calendly-webhook-signature"]),
  });

  if (!verifyCalendlySignature(req)) {
    return res.status(401).json({ message: "Invalid Calendly webhook signature" });
  }

  try {
    const eventName = req.body?.event;
    const payload = req.body?.payload || {};

    if (eventName === "invitee.created") {
      const { inviteeUri, eventUri, eventTypeUri, scheduledEvent } =
        getCalendlyUris(payload);
      const email = normalizeEmail(payload.email || payload.invitee?.email);

      if (!inviteeUri || !eventUri || !eventTypeUri || !email) {
        console.warn("Calendly invitee payload is missing required fields", {
          hasInviteeUri: Boolean(inviteeUri),
          hasEventUri: Boolean(eventUri),
          hasEmail: Boolean(email),
          hasEventTypeUri: Boolean(eventTypeUri),
        });
        // Acknowledge malformed/unmatchable events to avoid endless retries.
        return res.status(200).json({
          received: true,
          matched: false,
          reason: "Invitee URI, scheduled event URI, event type URI, or email was absent",
        });
      }

      const alreadySaved = await prisma.appointment.findFirst({
        where: {
          OR: [
            { calendlyInviteeUri: inviteeUri },
            { calendlyEventUri: eventUri },
          ],
        },
      });
      if (alreadySaved) {
        console.info("Calendly webhook duplicate ignored", {
          appointmentId: alreadySaved.id,
        });
        return res.status(200).json({ received: true, duplicate: true });
      }

      // Never fall back to email-only matching: a customer can have multiple paid services.\n      const paidOrder = await findEligiblePaidOrder({ email, eventTypeUri });

      if (!paidOrder) {
        console.warn("Calendly invitee could not be matched to an eligible paid service order", {
          email,
          eventTypeUri: eventTypeUri || null,
          eventUri,
        });
        return res.status(200).json({
          received: true,
          matched: false,
          reason: "No eligible paid service order matched the invitee",
        });
      }

      const startTime = scheduledEvent.start_time
        ? new Date(scheduledEvent.start_time)
        : null;
      if (startTime && Number.isNaN(startTime.getTime())) {
        console.warn("Calendly scheduled event contained an invalid start_time");
        return res.status(200).json({
          received: true,
          matched: false,
          reason: "Invalid scheduled event start time",
        });
      }

      const appointmentData = {
        userId: paidOrder.userId,
        serviceOrderId: paidOrder.id,
        serviceName: paidOrder.package.name,
        durationMinutes: paidOrder.package.durationMinutes,
        calendlyEventUri: eventUri,
        calendlyInviteeUri: inviteeUri,
        scheduledAt: startTime,
        cancelUrl: payload.cancel_url || null,
        rescheduleUrl: payload.reschedule_url || null,
        status: "BOOKED",
      };

      // The unique serviceOrderId and Calendly URIs protect against duplicate
      // deliveries. A concurrent duplicate can still race, so Prisma errors
      // are handled by the outer catch and logged for diagnosis.
      const appointment = await prisma.appointment.create({
        data: appointmentData,
      });

      console.info("Calendly appointment created", {
        appointmentId: appointment.id,
        serviceOrderId: paidOrder.id,
        hasScheduledAt: Boolean(startTime),
      });

      try {
        await sendServiceBookingEmails({
          appointment,
          user: paidOrder.user,
          servicePackage: paidOrder.package,
        });
      } catch (emailError) {
        // Email failure must not cause Calendly to retry an already-saved booking.
        console.error("Calendly appointment saved but confirmation email failed", {
          appointmentId: appointment.id,
          message: emailError.message,
        });
      }

      return res.status(200).json({
        received: true,
        matched: true,
        appointmentId: appointment.id,
      });
    }

    if (eventName === "invitee.canceled") {
      const inviteeUri = payload.uri || payload.invitee?.uri;
      if (inviteeUri) {
        const existingAppointment = await prisma.appointment.findUnique({
          where: { calendlyInviteeUri: inviteeUri },
          include: {
            user: true,
            serviceOrder: { include: { package: true } },
          },
        });

        if (existingAppointment && existingAppointment.status !== "CANCELLED") {
          const cancelledAppointment = await prisma.appointment.update({
            where: { id: existingAppointment.id },
            data: { status: "CANCELLED" },
          });

          if (existingAppointment.serviceOrder?.package) {
            try {
              await sendServiceBookingEmails({
                appointment: cancelledAppointment,
                user: existingAppointment.user,
                servicePackage: existingAppointment.serviceOrder.package,
                cancelled: true,
              });
            } catch (emailError) {
              console.error("Calendly cancellation saved but email failed", {
                appointmentId: cancelledAppointment.id,
                message: emailError.message,
              });
            }
          }
        }
      }

      return res.status(200).json({ received: true });
    }

    console.info("Calendly webhook event ignored", { event: eventName || "unknown" });
    return res.status(200).json({ received: true, ignored: true });
  } catch (error) {
    console.error("Calendly webhook processing error", {
      message: error.message,
      code: error.code || null,
      meta: error.meta || null,
    });
    return res.status(500).json({ message: "Webhook processing failed" });
  }
}

module.exports = { calendlyWebhook };
