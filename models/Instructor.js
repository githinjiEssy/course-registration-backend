import mongoose from "mongoose";

const instructorSchema = new mongoose.Schema({
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, default: "instructor" },
  assignedCourse:[{ type: mongoose.Schema.Types.ObjectId, ref: "Course" }]
});

export default mongoose.model("Instructor", instructorSchema);
