import User from "../model/User";
import jwt from "jsonwebtoken";
import TryCatch from "../middlewares/trycatch";
import { AuthenticatedRequest } from "../middlewares/isAuth";
import { oauth2client } from "../config/googleConfig";
import axios from "axios";
import { logger } from "../logger";

export const loginUser = TryCatch(async (req, res) => {
  const { code } = req.body;

  if (!code) {
    logger.warn("Login attempt missing authorization code");
    return res.status(400).json({
      message: "Authorization code is required",
    });
  }

  logger.debug("Exchanging authorization code for Google OAuth tokens");
  const googleRes = await oauth2client.getToken(code);

  oauth2client.setCredentials(googleRes.tokens);

  const userRes = await axios.get(
    `https://www.googleapis.com/oauth2/v1/userinfo?alt=json&access_token=${googleRes.tokens.access_token}`
  );
  const { email, name, picture } = userRes.data;

  let user = await User.findOne({ email });

  if (!user) {
    user = await User.create({
      name,
      email,
      image: picture,
    });
    logger.info({ userId: user._id, email }, "New user registered via Google OAuth");
  } else {
    logger.info({ userId: user._id, email }, "Existing user logged in via Google OAuth");
  }

  const token = jwt.sign({ user }, process.env.JWT_SEC as string, {
    expiresIn: "15d",
  });

  res.status(200).json({
    message: "Logged Success",
    token,
    user,
  });
});

const allowedRoles = ["customer", "rider", "seller"] as const;
type Role = (typeof allowedRoles)[number];

export const addUserRole = TryCatch(async (req: AuthenticatedRequest, res) => {
  if (!req.user?._id) {
    logger.warn("Unauthorized attempt to add user role");
    return res.status(401).json({
      message: "Unauthorized",
    });
  }

  const { role } = req.body as { role: Role };

  if (!allowedRoles.includes(role)) {
    logger.warn({ userId: req.user._id, role }, "Invalid role requested");
    return res.status(400).json({
      message: "Invalid role",
    });
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { role },
    { new: true }
  );

  if (!user) {
    logger.warn({ userId: req.user._id }, "User not found during role update");
    return res.status(404).json({
      message: "User not found",
    });
  }

  logger.info({ userId: user._id, role }, "User role updated successfully");

  const token = jwt.sign({ user }, process.env.JWT_SEC as string, {
    expiresIn: "15d",
  });

  res.json({ user, token });
});

export const myProfile = TryCatch(async (req: AuthenticatedRequest, res) => {
  const user = req.user;
  res.json(user);
});
