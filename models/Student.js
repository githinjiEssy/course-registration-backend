import mongoose from "mongoose";

const studentSchema = new mongoose.Schema({
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  idNumber: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, default: "student" },
  registeredCourses: [
    {
      courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course" },
      lecturerId: { type: mongoose.Schema.Types.ObjectId, ref: "Instructor" },
      status: { type: String, default: "Active" },
      registrationDate: { type: Date, default: Date.now },
    },
  ],
});

export default mongoose.model("Student", studentSchema);
