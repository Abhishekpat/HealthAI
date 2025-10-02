const crypto = require('crypto');

class PasswordGenerator {
  static generateSecurePassword(length = 8) {
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    
    const allChars = lowercase + uppercase + numbers;
    
    let password = '';
    
    // Ensure at least one character from each category
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += numbers[Math.floor(Math.random() * numbers.length)];
    
    // Fill the rest randomly
    for (let i = 3; i < length; i++) {
      password += allChars[Math.floor(Math.random() * allChars.length)];
    }
    
    // Shuffle the password
    return password.split('').sort(() => Math.random() - 0.5).join('');
  }

  static generatePatientPassword(name) {
    // Generate password based on name + random numbers
    const cleanName = name.toLowerCase().replace(/[^a-z]/g, '').substring(0, 4);
    const randomNum = Math.floor(Math.random() * 9999).toString().padStart(4, '0');
    return `${cleanName}${randomNum}`;
  }

  static generatePatientEmail(name, ngoId) {
    const cleanName = name.toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .substring(0, 10);
    
    const randomSuffix = crypto.randomBytes(3).toString('hex');
    
    return `${cleanName}.${randomSuffix}@healthai-${ngoId}.patient`;
  }

  static validatePassword(password) {
    const minLength = 6;
    const hasLowercase = /[a-z]/.test(password);
    const hasUppercase = /[A-Z]/.test(password);
    const hasNumbers = /\d/.test(password);

    return {
      isValid: password.length >= minLength && hasLowercase && hasUppercase && hasNumbers,
      requirements: {
        minLength: password.length >= minLength,
        hasLowercase,
        hasUppercase,
        hasNumbers
      }
    };
  }
}

module.exports = PasswordGenerator;