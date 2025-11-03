import express from "express";
import mongoose from "mongoose";
import Instructor from "../models/Instructor.js";
import Course from "../models/Course.js";


const router = express.Router();

// ✅ Instructor login - FIXED VERSION
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const instructor = await Instructor.findOne({ email });
    if (!instructor) {
      return res.status(404).json({ message: "Account not found" });
    }

    if (instructor.password !== password) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    res.json({
      message: "Login successful",
      instructor: {
        _id: instructor._id, // ✅ Changed from 'id' to '_id'
        firstName: instructor.firstName, // ✅ Add firstName
        lastName: instructor.lastName,   // ✅ Add lastName
        email: instructor.email,
        role: "instructor",
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// GET courses assigned to a specific instructor
router.get("/:instructorId/assigned-courses", async (req, res) => {
  try {
    const { instructorId } = req.params;
    
    console.log("🔍 Fetching courses for instructor:", instructorId);
    
    // Validate instructorId
    if (!instructorId || instructorId === 'undefined' || !mongoose.Types.ObjectId.isValid(instructorId)) {
      return res.status(400).json({ message: "Invalid instructor ID" });
    }

    // Find instructor to ensure they exist
    const instructor = await Instructor.findById(instructorId);
    if (!instructor) {
      return res.status(404).json({ message: "Instructor not found" });
    }

    // Find courses where this instructor is in the instructors array
    const courses = await Course.find({ 
      instructors: instructorId 
    }).populate('enrolledStudents', 'firstName lastName idNumber');

    console.log(`✅ Found ${courses.length} courses for instructor ${instructorId}`);
    
    res.json(courses);
  } catch (error) {
    console.error("❌ Error in /assigned-courses:", error);
    res.status(500).json({ 
      message: "Failed to fetch assigned courses",
      error: error.message 
    });
  }
});

// Register instructor for courses
router.post("/register-courses", async (req, res) => {
  try {
    const { instructorId, courseIds } = req.body;

    console.log("📝 Instructor course registration:", { instructorId, courseIds });

    // Validate input
    if (!instructorId || !courseIds || !Array.isArray(courseIds)) {
      return res.status(400).json({ message: "Invalid request data" });
    }

    // Validate instructor exists
    const instructor = await Instructor.findById(instructorId);
    if (!instructor) {
      return res.status(404).json({ message: "Instructor not found" });
    }

    // Limit to 3 courses max
    if (courseIds.length > 3) {
      return res.status(400).json({ message: "You can only teach up to 3 courses" });
    }

    const successfullyAssigned = [];

    // Process each course
    for (const courseId of courseIds) {
      try {
        const course = await Course.findById(courseId);
        if (!course) {
          console.log(`❌ Course ${courseId} not found`);
          continue;
        }

        // Check if instructor is already assigned to this course
        const alreadyAssigned = course.instructors.some(
          instId => instId && instId.toString() === instructorId
        );

        if (!alreadyAssigned) {
          // Add instructor to course
          course.instructors.push(instructorId);
          await course.save();
          console.log(`✅ Added instructor to course: ${course.title}`);
        }

        // Check if course is already in instructor's assigned courses
        const courseAlreadyAssigned = instructor.assignedCourse.some(
          assignedCourseId => assignedCourseId && assignedCourseId.toString() === courseId
        );

        if (!courseAlreadyAssigned) {
          // Add course to instructor's assigned courses
          instructor.assignedCourse.push(courseId);
          successfullyAssigned.push({
            course: course.title,
            code: course.code
          });
          console.log(`✅ Added course to instructor: ${course.title}`);
        }
      } catch (courseError) {
        console.error(`❌ Error processing course ${courseId}:`, courseError);
      }
    }

    await instructor.save();

    if (successfullyAssigned.length === 0) {
      return res.status(400).json({ message: "No new courses were assigned" });
    }

    res.status(200).json({
      message: `Successfully registered for ${successfullyAssigned.length} course(s)`,
      assignedCourses: successfullyAssigned,
      count: successfullyAssigned.length
    });

  } catch (error) {
    console.error("❌ Error in /register-courses:", error);
    res.status(500).json({
      message: "Server error during course registration",
      error: error.message
    });
  }
});

// Get instructor's assigned courses (updated version)
router.get("/:instructorId/assigned-courses", async (req, res) => {
  try {
    const { instructorId } = req.params;

    // Validate instructorId
    if (!instructorId || instructorId === 'undefined' || !mongoose.Types.ObjectId.isValid(instructorId)) {
      return res.status(400).json({ message: "Invalid instructor ID" });
    }

    // Find instructor and populate assigned courses
    const instructor = await Instructor.findById(instructorId)
      .populate({
        path: 'assignedCourse',
        populate: {
          path: 'enrolledStudents',
          select: 'firstName lastName idNumber'
        }
      });

    if (!instructor) {
      return res.status(404).json({ message: "Instructor not found" });
    }

    console.log(`✅ Found ${instructor.assignedCourse.length} assigned courses for instructor ${instructorId}`);

    res.json(instructor.assignedCourse || []);

  } catch (error) {
    console.error("❌ Error in /assigned-courses:", error);
    res.status(500).json({
      message: "Failed to fetch assigned courses",
      error: error.message
    });
  }
});

export default router;
