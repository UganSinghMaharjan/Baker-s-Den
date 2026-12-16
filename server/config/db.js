import mongoose from 'mongoose';

const LOCAL_MONGO_PATTERN = /^mongodb(?:\+srv)?:\/\/(?:[^/@]+@)?(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$|\?)/i;

const connectDB = async () => {
  const uri = String(process.env.MONGO_URI || '').trim();
  if (!uri) {
    return false;
  }

  const isProdOrVercel = Boolean(process.env.VERCEL) || process.env.NODE_ENV === 'production';
  if (isProdOrVercel && LOCAL_MONGO_PATTERN.test(uri)) {
    console.error(
      '[CONFIG] Invalid MONGO_URI in production/Vercel: localhost/127.0.0.1 is unreachable in serverless environments. Configure a MongoDB Atlas connection string (mongodb+srv://...).'
    );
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
