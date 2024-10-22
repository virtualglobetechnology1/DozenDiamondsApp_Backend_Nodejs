module.exports={
    HOST:process.env.HOST,
    USER: "root",
    PASSWORD : "",
    DB:"dozen_diamonds",
    dialect : 'mysql' , 
    pool:{
        max:5,
        min:1 ,
        acquire:300000,
        idle:10000
    }

}