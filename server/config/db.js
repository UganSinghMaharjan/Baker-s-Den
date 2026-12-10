import mongoose from 'mongoose';

const connectDB = async () => {
  if (!process.env.MONGO_URI) {
    console.warn('MONGO_URI not set — running with in-memory order store');
    return false;
  }
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 2500,
    });
    console.log('MongoDB connected');
    return true;
  } catch (err) {
    console.warn('MongoDB unavailable, falling back to in-memory order store:', err.message);
    return false;
  }
};

export default connectDB;
