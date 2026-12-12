import mongoose from 'mongoose';

const connectDB = async () => {
  const uri = String(process.env.MONGO_URI || '').trim();
  if (!uri) {
    return false;
  }

  if (mongoose.connection.readyState === 1) {
    return true;
  }

  if (!globalThis.__bakersdenMongoosePromise) {
    globalThis.__bakersdenMongoosePromise = mongoose
      .connect(uri, {
        serverSelectionTimeoutMS: 5000,
        bufferCommands: false,
      })
      .then(() => true)
      .catch((err) => {
        globalThis.__bakersdenMongoosePromise = null;
        console.warn('MongoDB unavailable, falling back to store file:', err.message);
        return false;
      });
  }

  return globalThis.__bakersdenMongoosePromise;
};

export default connectDB;
