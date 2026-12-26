const prisma = require("../prisma/client");

async function serviceBookings(req, res) {
  try {
    // Include every successful service payment, even before Calendly creates
    // its Appointment record. This keeps paid bookings visible to admins.
    const serviceOrders = await prisma.serviceOrder.findMany({
      where: { payStatus: "SUCCESS" },
      include: {
        user: { select: { id: true, name: true, email: true } },
        package: { select: { name: true, category: true, durationMinutes: true, price: true } },
        appointment: { include: { slot: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const bookings = serviceOrders.map((serviceOrder) => {
      const appointment = serviceOrder.appointment;
      return {
        id: appointment?.id ?? null,
        appointmentId: appointment?.id ?? null,
        serviceOrderId: serviceOrder.id,
        status: appointment?.status ?? "AWAITING_BOOKING",
        serviceName: serviceOrder.package?.name || "Healing session",
        bookedAt: appointment?.bookedAt || serviceOrder.createdAt,
        scheduledAt: appointment?.scheduledAt || null,
        durationMinutes: appointment?.durationMinutes || serviceOrder.package?.durationMinutes || null,
        slot: appointment?.slot || null,
        user: serviceOrder.user,
        serviceOrder: {
          id: serviceOrder.id,
          amount: serviceOrder.amount,
          payStatus: serviceOrder.payStatus,
          createdAt: serviceOrder.createdAt,
          package: serviceOrder.package,
        },
      };
    });

    return res.status(200).json(bookings);
  } catch (error) {
    console.error("Admin service bookings error:", error);
    return res.status(500).json({ message: "Unable to load service bookings" });
  }
}

async function updateServiceBookingStatus(req, res) {
  try {
    const id = Number(req.params.bookingId);
    const { status } = req.body;
    const allowed = ["BOOKED", "CANCELLED", "COMPLETED"];
    if (!Number.isInteger(id) || id < 1 || !allowed.includes(status)) {
      return res.status(400).json({ message: "Invalid booking ID or status" });
    }
    const booking = await prisma.appointment.update({
      where: { id },
      data: { status },
    });
    return res.status(200).json(booking);
  } catch (error) {
    console.error("Admin service booking update error:", error);
    return res.status(500).json({ message: "Unable to update service booking" });
  }
}

module.exports = { serviceBookings, updateServiceBookingStatus };
