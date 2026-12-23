import mongoose from "mongoose";

const ALLOWED_LOCAL_DEV_URIS = new Set([
  "mongodb://127.0.0.1:27017/QirotecHRMS_Dev",
  "mongodb://127.0.0.1:27018/QirotecHRMS_Dev",
]);

const connectDB = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is not configured");
    }

    if (
      process.env.NODE_ENV !== "production" &&
      !ALLOWED_LOCAL_DEV_URIS.has(process.env.MONGO_URI)
    ) {
      throw new Error(
        "Non-production backend refused to connect: MONGO_URI must target local QirotecHRMS_Dev (port 27017 or 27018)"
      );
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log(`DB Connected! Database: ${mongoose.connection.name}`);
  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error.message}`);
    throw error;
  }
};

export default connectDB;
