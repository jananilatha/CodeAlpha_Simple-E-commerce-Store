import bcrypt from 'bcryptjs';
import { UserModel } from '../models/userModel.js';
import { CartModel } from '../models/cartModel.js';
import { signToken, setAuthCookie, clearAuthCookie } from '../middleware/authMiddleware.js';

export async function register(req, res, next) {
  try {
    const { name, email, password, guestCart } = req.body;
    const existing = UserModel.findByEmail(email);
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = UserModel.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: hashedPassword,
      role: 'user',
    });

    if (Array.isArray(guestCart) && guestCart.length > 0) {
      CartModel.mergeGuestItems(user.id, guestCart);
    }

    const token = signToken(user);
    setAuthCookie(res, req, token);

    return res.status(201).json({
      message: 'Account created successfully.',
      user,
      adminClaimAvailable: UserModel.countAdmins() === 0,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password, guestCart } = req.body;
    const userRecord = UserModel.findByEmail(email);
    if (!userRecord) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, userRecord.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (Array.isArray(guestCart) && guestCart.length > 0) {
      CartModel.mergeGuestItems(userRecord.id, guestCart);
    }

    const safeUser = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      role: userRecord.role,
      created_at: userRecord.created_at,
    };

    const token = signToken(safeUser);
    setAuthCookie(res, req, token);

    return res.json({
      message: 'Signed in successfully.',
      user: safeUser,
      adminClaimAvailable: UserModel.countAdmins() === 0,
    });
  } catch (err) {
    next(err);
  }
}

export function logout(req, res) {
  clearAuthCookie(res, req);
  return res.json({ message: 'Signed out successfully.' });
}

export function getMe(req, res) {
  return res.json({
    user: req.user,
    adminClaimAvailable: UserModel.countAdmins() === 0 || Boolean(process.env.ADMIN_SETUP_CODE?.trim()),
  });
}

export function claimAdmin(req, res, next) {
  try {
    const configuredCode = process.env.ADMIN_SETUP_CODE?.trim();
    const adminCount = UserModel.countAdmins();

    if (configuredCode) {
      if (req.body.setupCode !== configuredCode) {
        return res.status(403).json({ message: 'Invalid admin setup code.' });
      }
    } else if (adminCount > 0) {
      return res.status(403).json({
        message: 'Store administrator is already configured.',
      });
    }

    const updatedUser = UserModel.promoteToAdmin(req.user.id);
    const token = signToken(updatedUser);
    setAuthCookie(res, req, token);

    return res.json({
      message: 'Administrator privileges activated.',
      user: updatedUser,
    });
  } catch (err) {
    next(err);
  }
}
