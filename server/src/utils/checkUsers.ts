import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import User from '../models/User';

dotenv.config();

export const checkUsers = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/NDS');
    const users = await User.find({});
    console.log(`Total users in DB: ${users.length}`);
    for (const u of users) {
      const matchAdmin = await bcrypt.compare('Admin@123', u.passwordHash);
      const matchOfficer = await bcrypt.compare('Officer@123', u.passwordHash);
      console.log(`- ${u.email} | Role: ${u.role} | Active: ${u.isActive} | Pass match (Admin@123): ${matchAdmin} | Pass match (Officer@123): ${matchOfficer}`);
    }
  } catch (e) {
    console.error(e);
  } finally {
    process.exit(0);
  }
};

checkUsers();
