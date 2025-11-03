// checkDatabase.js
import mongoose from "mongoose";
import Course from "./models/Course.js";
import Instructor from "./models/Instructor.js";
import Student from "./models/Student.js";
import dotenv from "dotenv";

dotenv.config();

async function checkDatabase() {
  try {
    const mongoURI = process.env.MONGO_URI + process.env.Database_Name;
    await mongoose.connect(mongoURI);
    
    console.log("🔍 DATABASE CHECK");
    console.log("==================");
    
    // Check counts
    const courseCount = await Course.countDocuments();
    const instructorCount = await Instructor.countDocuments();
    const studentCount = await Student.countDocuments();
    
    console.log(`📊 Courses: ${courseCount}`);
    console.log(`👨‍🏫 Instructors: ${instructorCount}`);
    console.log(`👨‍🎓 Students: ${studentCount}`);
    
    // Show actual data
    console.log("\n📋 COURSES:");
    const courses = await Course.find().populate("instructor");
    courses.forEach(course => {
      console.log(`- ${course.code}: ${course.title} (Instructor: ${course.instructor ? course.instructor.firstName : 'None'})`);
    });
    
    console.log("\n👨‍🏫 INSTRUCTORS:");
    const instructors = await Instructor.find();
    instructors.forEach(instructor => {
      console.log(`- ${instructor.firstName} ${instructor.lastName} (${instructor.email})`);
    });
    
    await mongoose.disconnect();
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

checkDatabase();