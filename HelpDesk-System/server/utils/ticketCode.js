const Counter = require('../models/Counter');

const generateTicketCode = async () => {
  const counter = await Counter.findByIdAndUpdate(
    { _id: 'ticketCode' },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  if (counter.seq < 1001) {
    const updated = await Counter.findByIdAndUpdate(
      { _id: 'ticketCode' },
      { $set: { seq: 1001 } },
      { new: true }
    );
    return `TCK-${updated.seq}`;
  }
  return `TCK-${counter.seq}`;
};

module.exports = generateTicketCode;
