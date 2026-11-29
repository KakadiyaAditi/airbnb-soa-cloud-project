const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { Booking } = require('../models');
const listingService = require('../services/listing/listing.service');
const bookingService = require('../services/booking/booking.service');
const config = require('../config/env');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function issueToken(user) {
  if (!config.jwtSecret) throw new ApiError(503, 'AUTH_NOT_CONFIGURED', 'Authentication is not configured on the server.');
  return jwt.sign({}, config.jwtSecret, { subject: String(user._id), expiresIn: '7d' });
}

function publicUser(user) {
  return { id: String(user._id), name: user.name, email: user.email };
}

async function register(req, res) {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2 || name.length > 100)
    throw ApiError.badRequest('Name must be between 2 and 100 characters.');
  if (email.length > 254 || !EMAIL.test(email))
    throw ApiError.badRequest('Enter a valid email address.');
  if (password.length < 8 || password.length > 72)
    throw ApiError.badRequest('Password must be between 8 and 72 characters.');

  const passwordHash = await bcrypt.hash(password, 12);
  let user;
  try {
    user = await User.create({ name, email, passwordHash });
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    throw error;
  }

  sendSuccess(res, { token: issueToken(user), user: publicUser(user) }, { status: 201 });
}

async function login(req, res) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');

  sendSuccess(res, { token: issueToken(user), user: publicUser(user) });
}

async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw new ApiError(401, 'INVALID_SESSION', 'Please log in again.');
  sendSuccess(res, publicUser(user));
}

async function myBookings(req, res) {
  const records = await Booking.find({ userId: req.user.id })
    .sort({ createdAt: -1, _id: -1 })
    .limit(100)
    .lean();

  const items = await Promise.all(records.map(async (record) => {
    const listing = await listingService.getListingById(String(record.listingId)).catch(() => null);
    return bookingService.formatBooking(record, listing);
  }));

  sendSuccess(res, items);
}

function logout(req, res) {
  sendSuccess(res, { message: 'Logged out. Clear the session token in the client.' });
}

module.exports = { register, login, me, myBookings, logout };
