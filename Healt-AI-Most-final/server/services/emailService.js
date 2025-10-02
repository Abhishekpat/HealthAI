const nodemailer = require('nodemailer');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.EMAIL_PORT) || 587,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
  }

  async sendPatientCredentials(patientEmail, patientName, tempPassword, doctorName) {
    try {
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: patientEmail,
        subject: 'Welcome to HealthAI - Your Account Details',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #3b82f6, #1d4ed8); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
              <h1 style="color: white; margin: 0; font-size: 28px;">Welcome to HealthAI</h1>
              <p style="color: #e0e7ff; margin: 10px 0 0 0;">Your Personal Health Management Platform</p>
            </div>
            
            <div style="background: white; padding: 30px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
              <h2 style="color: #1f2937; margin-bottom: 20px;">Hello ${patientName}!</h2>
              
              <p style="color: #4b5563; line-height: 1.6; margin-bottom: 20px;">
                Your healthcare provider <strong>${doctorName}</strong> has created a HealthAI account for you. 
                This platform will help you manage your medications, track symptoms, and receive personalized health guidance.
              </p>
              
              <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h3 style="color: #1f2937; margin-top: 0;">Your Login Credentials:</h3>
                <p style="margin: 10px 0;"><strong>Email:</strong> ${patientEmail}</p>
                <p style="margin: 10px 0;"><strong>Temporary Password:</strong> <code style="background: #e5e7eb; padding: 4px 8px; border-radius: 4px;">${tempPassword}</code></p>
              </div>
              
              <div style="background: #fef3c7; border: 1px solid #f59e0b; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <p style="color: #92400e; margin: 0; font-size: 14px;">
                  <strong>Important:</strong> Please change your password after your first login for security.
                </p>
              </div>
              
              <h3 style="color: #1f2937;">What you can do with HealthAI:</h3>
              <ul style="color: #4b5563; line-height: 1.8;">
                <li>💊 Receive medication reminders via SMS</li>
                <li>🤖 Chat with AI for health guidance</li>
                <li>📊 Track your symptoms and progress</li>
                <li>📱 Get personalized health recommendations</li>
              </ul>
              
              <div style="text-align: center; margin-top: 30px;">
                <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/login" 
                   style="background: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: 500;">
                  Login to HealthAI
                </a>
              </div>
              
              <p style="color: #6b7280; font-size: 12px; text-align: center; margin-top: 30px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
                If you have any questions, please contact your healthcare provider or reply to this email.
              </p>
            </div>
          </div>
        `
      };

      const result = await this.transporter.sendMail(mailOptions);
      console.log(`📧 Welcome email sent to ${patientEmail}: ${result.messageId}`);
      
      return {
        success: true,
        messageId: result.messageId
      };
    } catch (error) {
      console.error(`❌ Email failed to ${patientEmail}:`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async sendDoctorAlert(doctorEmail, patientName, alertMessage, priority) {
    try {
      const priorityColors = {
        urgent: '#dc2626',
        high: '#ea580c',
        medium: '#d97706',
        low: '#059669'
      };

      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: doctorEmail,
        subject: `[${priority.toUpperCase()}] Patient Alert: ${patientName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: ${priorityColors[priority]}; padding: 20px; text-align: center; border-radius: 10px 10px 0 0;">
              <h1 style="color: white; margin: 0;">Patient Alert</h1>
              <p style="color: white; margin: 10px 0 0 0; opacity: 0.9;">${priority.toUpperCase()} Priority</p>
            </div>
            
            <div style="background: white; padding: 30px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
              <h2 style="color: #1f2937;">Patient: ${patientName}</h2>
              <p style="color: #4b5563; line-height: 1.6;">${alertMessage}</p>
              
              <div style="text-align: center; margin-top: 20px;">
                <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/ngo-dashboard" 
                   style="background: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; display: inline-block;">
                  View in Dashboard
                </a>
              </div>
            </div>
          </div>
        `
      };

      const result = await this.transporter.sendMail(mailOptions);
      console.log(`📧 Doctor alert sent to ${doctorEmail}: ${result.messageId}`);
      
      return {
        success: true,
        messageId: result.messageId
      };
    } catch (error) {
      console.error(`❌ Doctor alert email failed:`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = new EmailService();