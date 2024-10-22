const isEmptyOrSpaces = (str) => {  
    
    return str === null || str.match(/^ *$/) !== null;
}


const validateEmail = (inputText) => {
    const mailformat = new RegExp('[a-z0-9]+@[a-z]+\.[a-z]{2,3}');
    if(mailformat.test(inputText))
    { 
        return true;
    }
    else
    { 
        return false;
    }
}

const validatePhone = (phoneNumber) => {
    const regExp = /^[6-9]\d{9}$/gi;
    return regExp.test(phoneNumber);
}

module.exports = {isEmptyOrSpaces, validateEmail, validatePhone};