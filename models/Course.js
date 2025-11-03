import mongoose from "mongoose";

const courseSchema = new mongoose.Schema({
  code: { type: String, required: true },
  title: { type: String, required: true },
  instructors: [{ type: mongoose.Schema.Types.ObjectId, ref: "Instructor" }],
  enrolledStudents: [{ type: mongoose.Schema.Types.ObjectId, ref: "Student" }], // 👈 multiple students
});

export default mongoose.model("Course", courseSchema);
